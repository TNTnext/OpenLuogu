use crate::auth::hash_password;
use anyhow::Context;
use sqlx::PgPool;
use uuid::Uuid;

const ADMIN_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_0001);
const P1000_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1000);
const P1001_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1001);
const P1002_ID: Uuid = Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_1002);

pub async fn seed_demo(pool: &PgPool) -> anyhow::Result<()> {
    let admin_password =
        std::env::var("ADMIN_PASSWORD").unwrap_or_else(|_| "OpenLuogu2026!".to_owned());
    let password_hash = hash_password(&admin_password).map_err(|err| anyhow::anyhow!(err))?;
    let admin_handle = std::env::var("ADMIN_USERNAME").unwrap_or_else(|_| "admin".to_owned());

    sqlx::query(
        r#"
        INSERT INTO users (id, handle, email, password_hash, display_name, role, bio)
        VALUES ($1, $2, 'admin@openluogu.local', $3, 'OpenLuogu Admin', 'admin', '站点管理员')
        ON CONFLICT (handle) DO NOTHING
        "#,
    )
    .bind(ADMIN_ID)
    .bind(admin_handle)
    .bind(password_hash)
    .execute(pool)
    .await
    .context("seed admin")?;

    seed_problem(
        pool,
        P1000_ID,
        "A1000",
        "A+B Problem",
        1,
        &["入门", "模拟"],
        "输入两个整数 $a$ 和 $b$，输出它们的和。",
        "一行两个整数 $a,b$。",
        "输出一个整数，表示 $a+b$。",
        &[("1 2", "3")],
        &[("1 2", "3"), ("100 200", "300"), ("-5 8", "3")],
    )
    .await?;

    seed_problem(
        pool,
        P1001_ID,
        "A1001",
        "区间求和",
        2,
        &["前缀和", "数组"],
        "给定长度为 $n$ 的整数序列和 $q$ 次询问，每次求区间 $[l,r]$ 的元素和。",
        "第一行 $n,q$。第二行 $n$ 个整数。接下来 $q$ 行每行 $l,r$。",
        "对于每个询问输出区间和，每个答案占一行。",
        &[("5 2\n1 2 3 4 5\n1 3\n2 5", "6\n14")],
        &[("5 2\n1 2 3 4 5\n1 3\n2 5", "6\n14")],
    )
    .await?;

    seed_problem(
        pool,
        P1002_ID,
        "A1002",
        "最大子段和",
        4,
        &["动态规划", "贪心"],
        "给定整数序列，求连续非空子段的最大和。",
        "第一行整数 $n$。第二行 $n$ 个整数。",
        "输出最大子段和。",
        &[("6\n-2 1 -3 4 -1 2", "5")],
        &[("6\n-2 1 -3 4 -1 2", "5"), ("3\n-3 -1 -2", "-1")],
    )
    .await?;

    sqlx::query(
        r#"
        INSERT INTO contests (id, slug, title, kind, status, starts_at, ends_at, description_md, participant_count)
        VALUES
          ($1, 'welcome-round', 'OpenLuogu 新手赛', 'oi', 'upcoming', now() + interval '2 days', now() + interval '2 days 3 hours', '面向新用户的入门比赛。', 128),
          ($2, 'weekly-01', '算法周赛 #1', 'acm', 'ended', now() - interval '4 days', now() - interval '4 days 2 hours', '经典算法题目。', 256)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO discussions (id, title, body_md, category, author_id, reply_count, view_count, pinned)
        VALUES
          ($1, '新版本开放测试', '欢迎体验 OpenLuogu 首个可运行版本，遇到问题请在本帖回复。', '公告', $3, 12, 503, true),
          ($2, '如何准备算法竞赛？', '分享你的训练计划与常用资源。', '学习交流', $3, 8, 287, false)
        ON CONFLICT (id) DO NOTHING
        "#,
    )
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2000))
    .bind(Uuid::from_u128(0x019b_0000_0000_7000_8000_0000_0000_2001))
    .bind(ADMIN_ID)
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO articles (id, slug, title, summary, body_md, category, author_id, reaction_count)
        VALUES ($1, 'two-pointers', '双指针入门：从有序数组到滑动窗口', '用两个移动边界解决一类高频问题。', '## 双指针\n\n双指针通过维护两个位置降低枚举复杂度。', '算法', $2, 64)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(ADMIN_ID)
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO trainings (id, slug, title, description_md, difficulty, problem_count, progress_percent)
        VALUES ($1, 'intro-path', '算法入门 30 题', '从输入输出、循环和数组开始，逐步进入基础算法。', 1, 30, 0)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO courses (id, slug, title, summary, teacher_name, difficulty, lesson_count, access_mode)
        VALUES ($1, 'cpp-foundation', 'C++ 算法基础', '从语法到常用数据结构，适合零基础学习者。', 'OpenLuogu 教研组', 1, 18, 'free')
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO help_articles (id, slug, title, category, body_md)
        VALUES
          ($1, 'submit-code', '如何提交代码', '评测', '在题目详情页选择语言，填写代码后点击提交。'),
          ($2, 'judge-result', '评测状态说明', '评测', 'AC 表示通过，WA 表示答案错误，TLE 表示超时。')
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(Uuid::now_v7())
    .execute(pool)
    .await?;

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn seed_problem(
    pool: &PgPool,
    id: Uuid,
    slug: &str,
    title: &str,
    difficulty: i16,
    tags: &[&str],
    statement: &str,
    input: &str,
    output: &str,
    samples: &[(&str, &str)],
    cases: &[(&str, &str)],
) -> anyhow::Result<()> {
    let inserted = sqlx::query(
        r#"
        INSERT INTO problems
          (id, slug, title, difficulty, statement_md, input_md, output_md, tags, author_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (slug) DO NOTHING
        "#,
    )
    .bind(id)
    .bind(slug)
    .bind(title)
    .bind(difficulty)
    .bind(statement)
    .bind(input)
    .bind(output)
    .bind(tags.iter().map(|tag| tag.to_string()).collect::<Vec<_>>())
    .bind(ADMIN_ID)
    .execute(pool)
    .await?;

    if inserted.rows_affected() == 0 {
        return Ok(());
    }

    for (index, (sample_input, sample_output)) in samples.iter().enumerate() {
        sqlx::query(
            "INSERT INTO problem_samples (id, problem_id, ordinal, input, output) VALUES ($1, $2, $3, $4, $5)",
        )
        .bind(Uuid::now_v7())
        .bind(id)
        .bind((index + 1) as i32)
        .bind(*sample_input)
        .bind(*sample_output)
        .execute(pool)
        .await?;
    }

    for (index, (case_input, case_output)) in cases.iter().enumerate() {
        let base_points = 100 / cases.len() as i32;
        let points = base_points + i32::from(index < (100 % cases.len()));
        sqlx::query(
            "INSERT INTO problem_test_cases (id, problem_id, ordinal, input, expected_output, points) VALUES ($1, $2, $3, $4, $5, $6)",
        )
        .bind(Uuid::now_v7())
        .bind(id)
        .bind((index + 1) as i32)
        .bind(*case_input)
        .bind(*case_output)
        .bind(points)
        .execute(pool)
        .await?;
    }

    Ok(())
}
