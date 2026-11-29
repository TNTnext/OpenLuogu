use anyhow::{Context, Result, anyhow};
use openluogu_domain::Language;
use sqlx::{PgPool, Row};
use std::{
    os::unix::process::ExitStatusExt,
    path::{Path, PathBuf},
    process::Stdio,
    time::{Duration, Instant},
};
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWriteExt},
    process::{Child, Command},
    time::timeout,
};
use tracing::{error, info, warn};
use tracing_subscriber::{EnvFilter, layer::SubscriberExt, util::SubscriberInitExt};
use uuid::Uuid;

const COMPILE_TIMEOUT: Duration = Duration::from_secs(15);
const MAX_COMPILE_OUTPUT: usize = 64 * 1024;
const MAX_OUTPUT: usize = 2 * 1024 * 1024;
const LEASE_SECONDS: i64 = 120;

#[derive(Debug, Clone)]
struct TestCase {
    ordinal: i32,
    input: String,
    expected_output: String,
    points: i32,
}

#[derive(Debug, Clone)]
struct JudgeJob {
    task_id: Uuid,
    submission_id: Uuid,
    language: String,
    source_code: String,
    time_limit_ms: i32,
    memory_limit_mb: i32,
    cases: Vec<TestCase>,
}

#[derive(Debug, Clone)]
struct RunResult {
    status: &'static str,
    time_ms: i32,
    memory_kb: i32,
    points: i32,
    output_excerpt: String,
}

#[derive(Debug)]
struct LanguageAdapter {
    source_name: &'static str,
    compile: Option<Vec<String>>,
    run: Vec<String>,
}

#[tokio::main]
async fn main() -> Result<()> {
    dotenvy::dotenv().ok();
    init_tracing();

    let database_url = std::env::var("DATABASE_URL")
        .context("DATABASE_URL is required; copy .env.example to .env")?;
    let worker_id = std::env::var("JUDGE_WORKER_ID").unwrap_or_else(|_| "local-1".to_owned());
    let poll_ms = std::env::var("JUDGE_POLL_MS")
        .ok()
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(400)
        .clamp(100, 10_000);

    let pool = PgPool::connect(&database_url)
        .await
        .context("connect PostgreSQL for judge worker")?;
    info!(%worker_id, "OpenLuogu judge worker started");

    loop {
        match claim_task(&pool, &worker_id).await {
            Ok(Some(job)) => {
                let task_id = job.task_id;
                let submission_id = job.submission_id;
                info!(%task_id, %submission_id, language = %job.language, "judge task claimed");
                if let Err(err) = execute_job(&pool, &worker_id, job).await {
                    error!(%task_id, error = %err, "judge task failed");
                    mark_failed(&pool, task_id, submission_id, &format!("{err:#}")).await?;
                }
            }
            Ok(None) => tokio::time::sleep(Duration::from_millis(poll_ms)).await,
            Err(err) => {
                warn!(error = %err, "claim judge task failed");
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
        }
    }
}

fn init_tracing() {
    let filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("openluogu_judge=info"));
    tracing_subscriber::registry()
        .with(filter)
        .with(tracing_subscriber::fmt::layer().json())
        .init();
}

async fn claim_task(pool: &PgPool, worker_id: &str) -> Result<Option<JudgeJob>> {
    let mut transaction = pool.begin().await?;
    sqlx::query(
        r#"
        WITH expired AS (
          UPDATE judge_tasks
          SET status = 'pending',
              worker_id = NULL,
              lease_until = NULL,
              available_at = now(),
              updated_at = now()
          WHERE status = 'running'
            AND lease_until IS NOT NULL
            AND lease_until < now()
          RETURNING submission_id
        )
        UPDATE submissions
        SET status = 'queued'
        WHERE id IN (SELECT submission_id FROM expired)
          AND status = 'judging'
        "#,
    )
    .execute(&mut *transaction)
    .await?;
    let row = sqlx::query(
        r#"
        SELECT
          t.id AS task_id,
          t.submission_id,
          s.language,
          s.source_code,
          p.time_limit_ms,
          p.memory_limit_mb
        FROM judge_tasks t
        JOIN submissions s ON s.id = t.submission_id
        JOIN problems p ON p.id = s.problem_id
        WHERE t.status = 'pending'
          AND t.available_at <= now()
        ORDER BY t.priority DESC, t.created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
        "#,
    )
    .fetch_optional(&mut *transaction)
    .await?;

    let Some(row) = row else {
        transaction.commit().await?;
        return Ok(None);
    };

    let task_id: Uuid = row.try_get("task_id")?;
    let submission_id: Uuid = row.try_get("submission_id")?;
    sqlx::query(
        r#"
        UPDATE judge_tasks
        SET status = 'running',
            worker_id = $1,
            lease_until = now() + ($2 * interval '1 second'),
            attempts = attempts + 1,
            updated_at = now()
        WHERE id = $3
        "#,
    )
    .bind(worker_id)
    .bind(LEASE_SECONDS)
    .bind(task_id)
    .execute(&mut *transaction)
    .await?;

    sqlx::query(
        r#"
        UPDATE submissions
        SET status = 'judging', started_at = COALESCE(started_at, now())
        WHERE id = $1
        "#,
    )
    .bind(submission_id)
    .execute(&mut *transaction)
    .await?;

    let cases = sqlx::query_as::<_, (i32, String, String, i32)>(
        r#"
        SELECT ordinal, input, expected_output, points
        FROM problem_test_cases
        WHERE problem_id = (SELECT problem_id FROM submissions WHERE id = $1)
        ORDER BY ordinal
        "#,
    )
    .bind(submission_id)
    .fetch_all(&mut *transaction)
    .await?
    .into_iter()
    .map(|(ordinal, input, expected_output, points)| TestCase {
        ordinal,
        input,
        expected_output,
        points,
    })
    .collect::<Vec<_>>();

    transaction.commit().await?;

    Ok(Some(JudgeJob {
        task_id,
        submission_id,
        language: row.try_get("language")?,
        source_code: row.try_get("source_code")?,
        time_limit_ms: row.try_get("time_limit_ms")?,
        memory_limit_mb: row.try_get("memory_limit_mb")?,
        cases,
    }))
}

async fn execute_job(pool: &PgPool, _worker_id: &str, job: JudgeJob) -> Result<()> {
    if job.cases.is_empty() {
        anyhow::bail!("题目没有测试点");
    }
    let language = Language::parse(&job.language)
        .ok_or_else(|| anyhow!("unsupported language: {}", job.language))?;
    let adapter = adapter_for(language)?;
    let workspace = make_workspace()?;
    let result = run_workspace(&workspace, &job, &adapter).await;

    let cleanup = std::fs::remove_dir_all(&workspace);
    if let Err(err) = cleanup {
        warn!(path = %workspace.display(), error = %err, "clean judge workspace failed");
    }

    let (status, score, compile_output, results) = match result {
        Ok(outcome) => outcome,
        Err(err) => {
            let message = format!("{err:#}");
            mark_failed(pool, job.task_id, job.submission_id, &message).await?;
            return Ok(());
        }
    };

    let mut transaction = pool.begin().await?;
    for result in &results {
        sqlx::query(
            r#"
            INSERT INTO judge_case_results
              (id, submission_id, case_ordinal, status, time_ms, memory_kb, points, output_excerpt)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (submission_id, case_ordinal) DO UPDATE SET
              status = EXCLUDED.status,
              time_ms = EXCLUDED.time_ms,
              memory_kb = EXCLUDED.memory_kb,
              points = EXCLUDED.points,
              output_excerpt = EXCLUDED.output_excerpt
            "#,
        )
        .bind(Uuid::now_v7())
        .bind(job.submission_id)
        .bind(result.0)
        .bind(result.1.status)
        .bind(result.1.time_ms)
        .bind(result.1.memory_kb)
        .bind(result.1.points)
        .bind(&result.1.output_excerpt)
        .execute(&mut *transaction)
        .await?;
    }

    sqlx::query(
        r#"
        UPDATE submissions
        SET status = $1, score = $2, compile_output = $3, finished_at = now()
        WHERE id = $4
        "#,
    )
    .bind(status)
    .bind(score)
    .bind(compile_output)
    .bind(job.submission_id)
    .execute(&mut *transaction)
    .await?;

    sqlx::query(
        r#"
        UPDATE judge_tasks
        SET status = 'completed', lease_until = NULL, updated_at = now()
        WHERE id = $1
        "#,
    )
    .bind(job.task_id)
    .execute(&mut *transaction)
    .await?;
    transaction.commit().await?;
    info!(task_id = %job.task_id, submission_id = %job.submission_id, %status, %score, "judge task completed");
    Ok(())
}

async fn run_workspace(
    workspace: &Path,
    job: &JudgeJob,
    adapter: &LanguageAdapter,
) -> Result<(&'static str, i32, String, Vec<(i32, RunResult)>)> {
    let source_path = workspace.join(adapter.source_name);
    std::fs::write(&source_path, &job.source_code)
        .with_context(|| format!("write {}", source_path.display()))?;

    let compile_output = if let Some(command) = &adapter.compile {
        let compile_memory_mb = (job.memory_limit_mb.saturating_mul(4)).clamp(512, 2048);
        let mut compile_command = sandbox_command(
            workspace,
            command,
            COMPILE_TIMEOUT.as_millis().min(i32::MAX as u128) as i32,
            compile_memory_mb,
        )?;
        compile_command
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        let output = timeout(COMPILE_TIMEOUT, compile_command.output())
            .await
            .map_err(|_| anyhow!("compile timeout"))??;
        let mut combined = output.stdout;
        combined.extend_from_slice(&output.stderr);
        let text = String::from_utf8_lossy(&combined).into_owned();
        if !output.status.success() {
            return Ok((
                "compile_error",
                0,
                truncate(&text, MAX_COMPILE_OUTPUT),
                Vec::new(),
            ));
        }
        truncate(&text, MAX_COMPILE_OUTPUT)
    } else {
        String::new()
    };

    let mut results = Vec::with_capacity(job.cases.len());
    let mut score = 0;
    let mut worst_status = "accepted";
    for case in &job.cases {
        let result = run_case(workspace, job, adapter, case).await?;
        if result.status == "accepted" {
            score += case.points;
        } else if status_rank(result.status) > status_rank(worst_status) {
            worst_status = result.status;
        }
        results.push((case.ordinal, result));
    }

    let final_status = if worst_status == "accepted" {
        "accepted"
    } else {
        worst_status
    };
    Ok((final_status, score, compile_output, results))
}

async fn run_case(
    workspace: &Path,
    job: &JudgeJob,
    adapter: &LanguageAdapter,
    case: &TestCase,
) -> Result<RunResult> {
    let mut command = sandbox_command(
        workspace,
        &adapter.run,
        job.time_limit_ms,
        job.memory_limit_mb,
    )?;
    command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);

    let started = Instant::now();
    let mut child = command.spawn().context("spawn sandbox")?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(case.input.as_bytes()).await?;
    }
    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| anyhow!("stdout unavailable"))?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| anyhow!("stderr unavailable"))?;
    let stdout_task = tokio::spawn(read_limited(stdout, MAX_OUTPUT));
    let stderr_task = tokio::spawn(read_limited(stderr, MAX_OUTPUT));

    let wait = timeout(
        Duration::from_millis((job.time_limit_ms.max(1) as u64) + 700),
        wait_for_exit(&mut child),
    )
    .await;
    let (status, timed_out) = match wait {
        Ok(result) => (Some(result?), false),
        Err(_) => {
            child.start_kill().ok();
            (Some(child.wait().await?), true)
        }
    };

    let output = stdout_task.await??;
    let errors = stderr_task.await??;
    let elapsed = started.elapsed().as_millis().min(i32::MAX as u128) as i32;
    let output_text = String::from_utf8_lossy(&output.bytes).into_owned();

    let signal = status.and_then(|status| status.signal());
    let status_code = if timed_out
        || matches!(signal, Some(libc::SIGXCPU))
        || (!status.is_some_and(|status| status.success()) && elapsed >= job.time_limit_ms.max(1))
    {
        "time_limit_exceeded"
    } else if matches!(signal, Some(libc::SIGKILL)) {
        "memory_limit_exceeded"
    } else if !status.is_some_and(|status| status.success()) {
        "runtime_error"
    } else if output.truncated {
        "output_limit_exceeded"
    } else if normalize_output(&output_text) == normalize_output(&case.expected_output) {
        "accepted"
    } else {
        "wrong_answer"
    };
    let excerpt = if status_code == "accepted" {
        String::new()
    } else if errors.bytes.is_empty() {
        truncate(&output_text, 512)
    } else {
        truncate(&String::from_utf8_lossy(&errors.bytes), 512)
    };

    Ok(RunResult {
        status: status_code,
        time_ms: elapsed,
        memory_kb: if status_code == "memory_limit_exceeded" {
            job.memory_limit_mb.saturating_mul(1024)
        } else {
            0
        },
        points: if status_code == "accepted" {
            case.points
        } else {
            0
        },
        output_excerpt: excerpt,
    })
}

async fn wait_for_exit(child: &mut Child) -> Result<std::process::ExitStatus> {
    Ok(child.wait().await?)
}

fn sandbox_command(
    workspace: &Path,
    argv: &[String],
    time_limit_ms: i32,
    memory_limit_mb: i32,
) -> Result<Command> {
    let sandbox = std::env::var("JUDGE_SANDBOX").unwrap_or_else(|_| "bwrap".to_owned());
    let mut command = if sandbox == "none" {
        let mut command = Command::new(&argv[0]);
        command.args(&argv[1..]).current_dir(workspace);
        command
    } else {
        let bwrap_path =
            command_path("bwrap").ok_or_else(|| anyhow!("bubblewrap executable not found"))?;
        let prlimit_path =
            command_path("prlimit").ok_or_else(|| anyhow!("prlimit executable not found"))?;
        let mut bwrap = Command::new(bwrap_path);
        bwrap.args([
            "--unshare-all",
            "--die-with-parent",
            "--new-session",
            "--tmpfs",
            "/",
            "--ro-bind",
            "/usr",
            "/usr",
            "--symlink",
            "usr/bin",
            "/bin",
            "--symlink",
            "usr/lib",
            "/lib",
            "--symlink",
            "usr/lib64",
            "/lib64",
            "--symlink",
            "usr/sbin",
            "/sbin",
            "--dev",
            "/dev",
            "--proc",
            "/proc",
            "--tmpfs",
            "/tmp",
            "--bind",
            workspace.to_string_lossy().as_ref(),
            "/tmp",
            "--chdir",
            "/tmp",
            "--clearenv",
            "--setenv",
            "PATH",
            "/root/.cargo/bin:/usr/local/bin:/usr/bin:/bin",
            "--setenv",
            "HOME",
            "/tmp",
            "--setenv",
            "LANG",
            "C.UTF-8",
            "--setenv",
            "RUSTUP_HOME",
            "/root/.rustup",
            "--setenv",
            "CARGO_HOME",
            "/root/.cargo",
        ]);
        for path in [
            "/opt/node22",
            "/root/.cargo/bin",
            "/root/.rustup",
            "/etc/alternatives",
            "/etc/java-21-openjdk",
            "/etc/ld.so.cache",
            "/etc/ld.so.conf",
            "/etc/ld.so.conf.d",
            "/etc/hostname",
            "/etc/localtime",
            "/etc/nsswitch.conf",
            "/etc/passwd",
            "/etc/group",
            "/etc/hosts",
        ] {
            if Path::new(path).exists() {
                bwrap.args(["--ro-bind", path, path]);
            }
        }
        bwrap.arg("--");
        bwrap.arg(prlimit_path);
        bwrap.args([
            format!("--cpu={}", (time_limit_ms.max(1) as u64).div_ceil(1000)),
            format!("--as={}", (memory_limit_mb.max(32) as u64) * 1024 * 1024),
            "--nproc=128".to_owned(),
            "--nofile=256".to_owned(),
            "--fsize=8388608".to_owned(),
            "--core=0".to_owned(),
            "--".to_owned(),
        ]);
        bwrap
    };

    for arg in argv {
        command.arg(arg);
    }
    Ok(command)
}

fn adapter_for(language: Language) -> Result<LanguageAdapter> {
    fn c(
        compiler: &str,
        standard: &str,
        source: &'static str,
        output: &'static str,
    ) -> LanguageAdapter {
        LanguageAdapter {
            source_name: source,
            compile: Some(vec![
                compiler.to_owned(),
                "-O2".to_owned(),
                standard.to_owned(),
                "-pipe".to_owned(),
                "-o".to_owned(),
                output.to_owned(),
                source.to_owned(),
            ]),
            run: vec![format!("./{output}")],
        }
    }
    Ok(match language {
        Language::C11 => c("gcc", "-std=c11", "main.c", "main"),
        Language::Cpp17 => c("g++", "-std=c++17", "main.cpp", "main"),
        Language::Cpp20 => c("g++", "-std=c++20", "main.cpp", "main"),
        Language::Rust => LanguageAdapter {
            source_name: "main.rs",
            compile: Some(vec![
                "rustc".to_owned(),
                "-O".to_owned(),
                "main.rs".to_owned(),
                "-o".to_owned(),
                "main".to_owned(),
            ]),
            run: vec!["./main".to_owned()],
        },
        Language::Go => LanguageAdapter {
            source_name: "main.go",
            compile: Some(vec![
                "go".to_owned(),
                "build".to_owned(),
                "-trimpath".to_owned(),
                "-o".to_owned(),
                "main".to_owned(),
                "main.go".to_owned(),
            ]),
            run: vec!["./main".to_owned()],
        },
        Language::Java17 | Language::Java21 => LanguageAdapter {
            source_name: "Main.java",
            compile: Some(vec!["javac".to_owned(), "Main.java".to_owned()]),
            run: vec![
                "java".to_owned(),
                "-cp".to_owned(),
                ".".to_owned(),
                "Main".to_owned(),
            ],
        },
        Language::Python312 => LanguageAdapter {
            source_name: "main.py",
            compile: None,
            run: vec!["/usr/bin/python3".to_owned(), "main.py".to_owned()],
        },
        Language::PyPy3 => LanguageAdapter {
            source_name: "main.py",
            compile: None,
            run: vec!["pypy3".to_owned(), "main.py".to_owned()],
        },
        Language::Node20 | Language::Node22 => LanguageAdapter {
            source_name: "main.js",
            compile: None,
            run: vec!["node".to_owned(), "main.js".to_owned()],
        },
    })
}

struct LimitedBytes {
    bytes: Vec<u8>,
    truncated: bool,
}

async fn read_limited<R: AsyncRead + Unpin>(
    mut reader: R,
    limit: usize,
) -> std::io::Result<LimitedBytes> {
    let mut bytes = Vec::new();
    let mut buffer = [0_u8; 8192];
    let mut truncated = false;
    loop {
        let count = reader.read(&mut buffer).await?;
        if count == 0 {
            break;
        }
        if bytes.len() < limit {
            let remaining = limit - bytes.len();
            bytes.extend_from_slice(&buffer[..count.min(remaining)]);
            if count > remaining {
                truncated = true;
            }
        } else {
            truncated = true;
        }
    }
    Ok(LimitedBytes { bytes, truncated })
}

fn normalize_output(value: &str) -> String {
    let normalized = value
        .lines()
        .map(|line| line.trim_end_matches([' ', '\t', '\r']))
        .collect::<Vec<_>>()
        .join("\n");
    normalized.trim_end().to_owned()
}

fn truncate(value: &str, max: usize) -> String {
    value.chars().take(max).collect()
}

fn status_rank(status: &str) -> u8 {
    match status {
        "accepted" => 0,
        "wrong_answer" => 1,
        "presentation_error" => 2,
        "time_limit_exceeded" => 3,
        "memory_limit_exceeded" => 4,
        "runtime_error" => 5,
        "output_limit_exceeded" => 6,
        "compile_error" => 7,
        _ => 8,
    }
}

fn make_workspace() -> Result<PathBuf> {
    let path = std::env::temp_dir().join(format!("openluogu-judge-{}", Uuid::now_v7()));
    std::fs::create_dir(&path).with_context(|| format!("create {}", path.display()))?;
    Ok(path)
}

fn command_path(name: &str) -> Option<PathBuf> {
    std::env::var_os("PATH").and_then(|paths| {
        std::env::split_paths(&paths)
            .map(|directory| directory.join(name))
            .find(|path| path.is_file())
    })
}

async fn mark_failed(
    pool: &PgPool,
    task_id: Uuid,
    submission_id: Uuid,
    message: &str,
) -> Result<()> {
    let mut transaction = pool.begin().await?;
    sqlx::query(
        r#"
        UPDATE submissions
        SET status = 'system_error', finished_at = now()
        WHERE id = $1
        "#,
    )
    .bind(submission_id)
    .execute(&mut *transaction)
    .await?;
    sqlx::query(
        r#"
        UPDATE judge_tasks
        SET status = 'failed', lease_until = NULL, updated_at = now()
        WHERE id = $1
        "#,
    )
    .bind(task_id)
    .execute(&mut *transaction)
    .await?;
    transaction.commit().await?;
    error!(%task_id, %submission_id, %message, "judge marked failed");
    Ok(())
}
