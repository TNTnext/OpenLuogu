use crate::{
    auth::{
        clear_session_headers, create_session, current_user, delete_session, hash_password,
        require_csrf, require_user, session_headers, verify_password,
    },
    error::{ApiError, ApiResult},
    state::AppState,
};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    routing::{get, post},
};
use chrono::{DateTime, Utc};
use openluogu_domain::{Language, SUPPORTED_LANGUAGES, SampleCase};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{Postgres, Row, Transaction};
use uuid::Uuid;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/health/live", get(health_live))
        .route("/health/ready", get(health_ready))
        .route("/api/v1/openapi.json", get(openapi))
        .route("/api/v1/meta", get(meta))
        .route("/api/v1/auth/register", post(register))
        .route("/api/v1/auth/login", post(login))
        .route("/api/v1/auth/logout", post(logout))
        .route("/api/v1/me", get(me))
        .route("/api/v1/problems", get(list_problems))
        .route("/api/v1/problems/{slug}", get(get_problem))
        .route(
            "/api/v1/problems/{slug}/submissions",
            post(create_submission),
        )
        .route("/api/v1/submissions", get(list_submissions))
        .route("/api/v1/submissions/{id}", get(get_submission))
        .route("/api/v1/contests", get(list_contests))
        .route("/api/v1/contests/{slug}", get(get_contest))
        .route("/api/v1/discussions", get(list_discussions))
        .route("/api/v1/discussions/{id}", get(get_discussion))
        .route("/api/v1/articles", get(list_articles))
        .route("/api/v1/articles/{slug}", get(get_article))
        .route("/api/v1/trainings", get(list_trainings))
        .route("/api/v1/trainings/{slug}", get(get_training))
        .route("/api/v1/courses", get(list_courses))
        .route("/api/v1/courses/{slug}", get(get_course))
        .route("/api/v1/help/articles", get(list_help_articles))
        .route("/api/v1/help/articles/{slug}", get(get_help_article))
        .route("/api/v1/tickets", post(create_ticket))
        .route("/api/v1/admin/stats", get(admin_stats))
        .route("/api/v1/admin/users", get(admin_users))
}

async fn health_live() -> Json<Value> {
    Json(json!({"status": "ok"}))
}

async fn health_ready(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let version: String = sqlx::query_scalar("SELECT version()")
        .fetch_one(&state.pool)
        .await?;
    Ok(Json(json!({"status": "ready", "database": version})))
}

async fn openapi() -> Json<Value> {
    Json(json!({
        "openapi": "3.1.0",
        "info": {"title": "OpenLuogu API", "version": "0.1.0"},
        "servers": [{"url": "/api/v1"}],
        "paths": {
            "/problems": {"get": {"summary": "题目列表"}},
            "/problems/{slug}": {"get": {"summary": "题目详情"}},
            "/problems/{slug}/submissions": {"post": {"summary": "创建提交"}},
            "/submissions/{id}": {"get": {"summary": "提交详情"}},
            "/contests": {"get": {"summary": "比赛列表"}},
            "/contests/{slug}": {"get": {"summary": "比赛详情"}},
            "/discussions": {"get": {"summary": "讨论列表"}},
            "/discussions/{id}": {"get": {"summary": "讨论详情"}},
            "/articles": {"get": {"summary": "文章列表"}},
            "/articles/{slug}": {"get": {"summary": "文章详情"}},
            "/trainings": {"get": {"summary": "训练题单列表"}},
            "/trainings/{slug}": {"get": {"summary": "训练题单详情"}},
            "/courses": {"get": {"summary": "课程列表"}},
            "/courses/{slug}": {"get": {"summary": "课程详情"}},
            "/help/articles": {"get": {"summary": "帮助文档"}},
            "/help/articles/{slug}": {"get": {"summary": "帮助文档详情"}}
        }
    }))
}

async fn meta() -> Json<Value> {
    Json(json!({
        "name": "OpenLuogu",
        "version": "0.1.0",
        "languages": SUPPORTED_LANGUAGES.iter().map(|(id, name)| json!({"id": id, "name": name})).collect::<Vec<_>>()
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegisterInput {
    handle: String,
    email: Option<String>,
    password: String,
    display_name: Option<String>,
}

async fn register(
    State(state): State<AppState>,
    Json(input): Json<RegisterInput>,
) -> ApiResult<impl IntoResponse> {
    let handle = input.handle.trim().to_lowercase();
    if !(3..=24).contains(&handle.len())
        || !handle
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
    {
        return Err(ApiError::bad_request(
            "用户名需要 3 到 24 位，仅允许字母、数字和下划线",
        ));
    }
    let display_name = input
        .display_name
        .unwrap_or_else(|| input.handle.trim().to_owned());
    let email = input.email.filter(|value| !value.trim().is_empty());
    let password_hash = hash_password(&input.password)?;
    let id = Uuid::now_v7();

    sqlx::query(
        r#"
        INSERT INTO users (id, handle, email, password_hash, display_name)
        VALUES ($1, $2, $3, $4, $5)
        "#,
    )
    .bind(id)
    .bind(&handle)
    .bind(email)
    .bind(password_hash)
    .bind(display_name)
    .execute(&state.pool)
    .await
    .map_err(|err| match &err {
        sqlx::Error::Database(database) if database.is_unique_violation() => {
            ApiError::conflict("用户名或邮箱已被使用")
        }
        _ => ApiError::Database(err),
    })?;

    let (token, csrf) = create_session(&state, id).await?;
    let headers = session_headers(&token, &csrf);
    let user = user_payload(&state.pool, id).await?;
    Ok((
        StatusCode::CREATED,
        headers,
        Json(json!({"user": user, "csrfToken": csrf})),
    ))
}

#[derive(Deserialize)]
struct LoginInput {
    account: String,
    password: String,
}

async fn login(
    State(state): State<AppState>,
    Json(input): Json<LoginInput>,
) -> ApiResult<impl IntoResponse> {
    let row = sqlx::query_as::<_, (Uuid, String)>(
        r#"
        SELECT id, password_hash
        FROM users
        WHERE lower(handle) = lower($1) OR lower(email) = lower($1)
        LIMIT 1
        "#,
    )
    .bind(input.account.trim())
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::Unauthorized)?;

    if !verify_password(&input.password, &row.1) {
        return Err(ApiError::Unauthorized);
    }

    let (token, csrf) = create_session(&state, row.0).await?;
    let headers = session_headers(&token, &csrf);
    let user = user_payload(&state.pool, row.0).await?;
    Ok((headers, Json(json!({"user": user, "csrfToken": csrf}))))
}

async fn logout(State(state): State<AppState>, headers: HeaderMap) -> ApiResult<impl IntoResponse> {
    delete_session(&state.pool, &headers).await?;
    Ok((clear_session_headers(), Json(json!({"ok": true}))))
}

async fn me(State(state): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let Some(user) = current_user(&state.pool, &headers).await? else {
        return Ok(Json(json!({"user": null})));
    };
    Ok(Json(json!({
        "user": {
            "id": user.id,
            "handle": user.handle,
            "displayName": user.display_name,
            "role": user.role
        },
        "csrfToken": user.csrf_token
    })))
}

async fn user_payload(pool: &sqlx::PgPool, id: Uuid) -> ApiResult<Value> {
    let row = sqlx::query_as::<_, (Uuid, String, String, String, Option<String>)>(
        "SELECT id, handle, display_name, role, avatar_url FROM users WHERE id = $1",
    )
    .bind(id)
    .fetch_one(pool)
    .await?;
    Ok(json!({
        "id": row.0,
        "handle": row.1,
        "displayName": row.2,
        "role": row.3,
        "avatarUrl": row.4
    }))
}

#[derive(Deserialize)]
struct ListQuery {
    q: Option<String>,
    difficulty: Option<i16>,
    limit: Option<i64>,
}

async fn list_problems(
    State(state): State<AppState>,
    Query(query): Query<ListQuery>,
) -> ApiResult<Json<Value>> {
    let limit = query.limit.unwrap_or(50).clamp(1, 100);
    let keyword = format!("%{}%", query.q.unwrap_or_default());
    let rows = sqlx::query_as::<_, (Uuid, String, String, i16, Vec<String>, String)>(
        r#"
        SELECT id, slug, title, difficulty, tags, status
        FROM problems
        WHERE status = 'published'
          AND visibility = 'public'
          AND (title ILIKE $1 OR slug ILIKE $1)
          AND ($2::smallint IS NULL OR difficulty = $2)
        ORDER BY difficulty, slug
        LIMIT $3
        "#,
    )
    .bind(keyword)
    .bind(query.difficulty)
    .bind(limit)
    .fetch_all(&state.pool)
    .await?;

    let items = rows
        .into_iter()
        .map(|(id, slug, title, difficulty, tags, status)| {
            json!({
                "id": id,
                "slug": slug,
                "title": title,
                "difficulty": difficulty,
                "tags": tags,
                "status": status,
                "acceptanceRate": Value::Null
            })
        })
        .collect::<Vec<_>>();

    Ok(Json(json!({"items": items, "nextCursor": Value::Null})))
}

async fn get_problem(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        r#"
        SELECT p.id, p.slug, p.title, p.difficulty, p.tags, p.statement_md,
               p.input_md, p.output_md, p.hint_md, p.time_limit_ms,
               p.memory_limit_mb,
               (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = p.id)
                   AS submission_count,
               (SELECT COUNT(*) FROM submissions s
                WHERE s.problem_id = p.id AND s.status = 'accepted')
                   AS accepted_count
        FROM problems p
        WHERE p.slug = $1 AND p.status = 'published' AND p.visibility = 'public'
        "#,
    )
    .bind(&slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;

    let id: Uuid = row.try_get("id")?;
    let samples = sqlx::query_as::<_, (String, String, String)>(
        "SELECT input, output, explanation_md FROM problem_samples WHERE problem_id = $1 ORDER BY ordinal",
    )
    .bind(id)
    .fetch_all(&state.pool)
    .await?
    .into_iter()
    .map(|(input, output, explanation_md)| SampleCase {
        input,
        output,
        explanation_md,
    })
    .collect::<Vec<_>>();

    let user = current_user(&state.pool, &headers).await?;
    let (accepted, attempted) = if let Some(user) = user {
        sqlx::query_as::<_, (bool, bool)>(
            r#"
            SELECT
              COALESCE(bool_or(status = 'accepted'), false),
              COUNT(*) > 0
            FROM submissions
            WHERE user_id = $1 AND problem_id = $2
            "#,
        )
        .bind(user.id)
        .bind(id)
        .fetch_one(&state.pool)
        .await?
    } else {
        (false, false)
    };

    Ok(Json(json!({
        "id": id,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "difficulty": row.try_get::<i16, _>("difficulty")?,
        "tags": row.try_get::<Vec<String>, _>("tags")?,
        "statementMd": row.try_get::<String, _>("statement_md")?,
        "inputMd": row.try_get::<String, _>("input_md")?,
        "outputMd": row.try_get::<String, _>("output_md")?,
        "hintMd": row.try_get::<String, _>("hint_md")?,
        "timeLimitMs": row.try_get::<i32, _>("time_limit_ms")?,
        "memoryLimitMb": row.try_get::<i32, _>("memory_limit_mb")?,
        "submissionCount": row.try_get::<i64, _>("submission_count")?,
        "acceptedCount": row.try_get::<i64, _>("accepted_count")?,
        "samples": samples,
        "accepted": accepted,
        "attempted": attempted
    })))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SubmitInput {
    language: String,
    source_code: String,
}

async fn create_submission(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(slug): Path<String>,
    Json(input): Json<SubmitInput>,
) -> ApiResult<(StatusCode, Json<Value>)> {
    let user = require_user(&state.pool, &headers).await?;
    require_csrf(&headers, &user)?;
    let idempotency_key = require_idempotency_key(&headers)?;

    if input.source_code.len() > 256 * 1024 {
        return Err(ApiError::bad_request("代码长度超过 256 KiB"));
    }
    if Language::parse(&input.language).is_none() {
        return Err(ApiError::bad_request("不支持该语言"));
    }

    let problem_id: Uuid = sqlx::query_scalar(
        "SELECT id FROM problems WHERE slug = $1 AND status = 'published' AND visibility = 'public'",
    )
    .bind(&slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;

    let submission_id = Uuid::now_v7();
    let task_id = Uuid::now_v7();
    let mut transaction = state.pool.begin().await?;
    if let Some(stored) =
        idempotency_lookup(&mut transaction, user.id, "submission", &idempotency_key).await?
    {
        transaction.commit().await?;
        return Ok(stored);
    }
    sqlx::query(
        r#"
        INSERT INTO submissions (id, user_id, problem_id, language, source_code, status)
        VALUES ($1, $2, $3, $4, $5, 'queued')
        "#,
    )
    .bind(submission_id)
    .bind(user.id)
    .bind(problem_id)
    .bind(&input.language)
    .bind(&input.source_code)
    .execute(&mut *transaction)
    .await?;
    sqlx::query("INSERT INTO judge_tasks (id, submission_id, priority) VALUES ($1, $2, 0)")
        .bind(task_id)
        .bind(submission_id)
        .execute(&mut *transaction)
        .await?;
    let body = json!({"id": submission_id, "status": "queued"});
    idempotency_store(
        &mut transaction,
        user.id,
        "submission",
        &idempotency_key,
        StatusCode::CREATED,
        &body,
    )
    .await?;
    transaction.commit().await?;

    Ok((StatusCode::CREATED, Json(body)))
}

#[derive(Deserialize)]
struct SubmissionQuery {
    user: Option<String>,
    problem: Option<String>,
    limit: Option<i64>,
}

async fn list_submissions(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<SubmissionQuery>,
) -> ApiResult<Json<Value>> {
    let current = current_user(&state.pool, &headers).await?;
    let current_id = current.as_ref().map(|user| user.id);
    let user_handle = query.user;
    let problem_slug = query.problem;
    let limit = query.limit.unwrap_or(30).clamp(1, 100);
    let rows = sqlx::query(
        r#"
        SELECT s.id, p.slug, p.title, s.language, s.status, s.score, s.created_at, s.finished_at
        FROM submissions s
        JOIN problems p ON p.id = s.problem_id
        JOIN users u ON u.id = s.user_id
        WHERE ($1::uuid IS NULL OR s.user_id = $1)
          AND ($2::text IS NULL OR u.handle = $2)
          AND ($3::text IS NULL OR p.slug = $3)
        ORDER BY s.created_at DESC
        LIMIT $4
        "#,
    )
    .bind(current_id)
    .bind(user_handle)
    .bind(problem_slug)
    .bind(limit)
    .fetch_all(&state.pool)
    .await?;

    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "problemSlug": row.get::<String, _>("slug"),
                "problemTitle": row.get::<String, _>("title"),
                "language": row.get::<String, _>("language"),
                "status": row.get::<String, _>("status"),
                "score": row.get::<i32, _>("score"),
                "createdAt": row.get::<DateTime<Utc>, _>("created_at"),
                "finishedAt": row.get::<Option<DateTime<Utc>>, _>("finished_at")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items, "nextCursor": Value::Null})))
}

async fn get_submission(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let current = current_user(&state.pool, &headers).await?;
    let row = sqlx::query(
        r#"
        SELECT s.id, s.user_id, s.language, s.status, s.score, s.compile_output,
               s.created_at, s.finished_at, s.source_code, p.slug, p.title
        FROM submissions s
        JOIN problems p ON p.id = s.problem_id
        WHERE s.id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;

    let owner: Uuid = row.try_get("user_id")?;
    let can_view_source = current
        .as_ref()
        .is_some_and(|user| user.id == owner || user.role == "admin" || user.role == "moderator");
    let cases = sqlx::query_as::<_, (i32, String, i32, i32, i32, String)>(
        r#"
        SELECT case_ordinal, status, time_ms, memory_kb, points, output_excerpt
        FROM judge_case_results
        WHERE submission_id = $1
        ORDER BY case_ordinal
        "#,
    )
    .bind(id)
    .fetch_all(&state.pool)
    .await?
    .into_iter()
    .map(
        |(ordinal, status, time_ms, memory_kb, points, output_excerpt)| {
            json!({
                "ordinal": ordinal,
                "status": status,
                "timeMs": time_ms,
                "memoryKb": memory_kb,
                "points": points,
                "outputExcerpt": output_excerpt
            })
        },
    )
    .collect::<Vec<_>>();

    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "problemSlug": row.try_get::<String, _>("slug")?,
        "problemTitle": row.try_get::<String, _>("title")?,
        "language": row.try_get::<String, _>("language")?,
        "status": row.try_get::<String, _>("status")?,
        "score": row.try_get::<i32, _>("score")?,
        "compileOutput": row.try_get::<String, _>("compile_output")?,
        "sourceCode": if can_view_source { Value::String(row.try_get::<String, _>("source_code")?) } else { Value::Null },
        "createdAt": row.try_get::<DateTime<Utc>, _>("created_at")?,
        "finishedAt": row.try_get::<Option<DateTime<Utc>>, _>("finished_at")?,
        "cases": cases
    })))
}

async fn list_contests(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, slug, title, kind, status, starts_at, ends_at, participant_count FROM contests ORDER BY starts_at DESC",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "slug": row.get::<String, _>("slug"),
                "title": row.get::<String, _>("title"),
                "kind": row.get::<String, _>("kind"),
                "status": row.get::<String, _>("status"),
                "startsAt": row.get::<DateTime<Utc>, _>("starts_at"),
                "endsAt": row.get::<DateTime<Utc>, _>("ends_at"),
                "participantCount": row.get::<i32, _>("participant_count")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_contest(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        "SELECT id, slug, title, kind, status, starts_at, ends_at, description_md, participant_count FROM contests WHERE slug = $1",
    )
    .bind(slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "kind": row.try_get::<String, _>("kind")?,
        "status": row.try_get::<String, _>("status")?,
        "startsAt": row.try_get::<DateTime<Utc>, _>("starts_at")?,
        "endsAt": row.try_get::<DateTime<Utc>, _>("ends_at")?,
        "descriptionMd": row.try_get::<String, _>("description_md")?,
        "participantCount": row.try_get::<i32, _>("participant_count")?
    })))
}

async fn list_discussions(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, title, category, reply_count, view_count, pinned, created_at FROM discussions ORDER BY pinned DESC, created_at DESC LIMIT 30",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "title": row.get::<String, _>("title"),
                "category": row.get::<String, _>("category"),
                "replyCount": row.get::<i32, _>("reply_count"),
                "viewCount": row.get::<i32, _>("view_count"),
                "pinned": row.get::<bool, _>("pinned"),
                "createdAt": row.get::<DateTime<Utc>, _>("created_at")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_discussion(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        r#"
        SELECT d.id, d.title, d.body_md, d.category, d.reply_count, d.view_count,
               d.pinned, d.created_at, u.handle, u.display_name
        FROM discussions d
        LEFT JOIN users u ON u.id = d.author_id
        WHERE d.id = $1
        "#,
    )
    .bind(id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "title": row.try_get::<String, _>("title")?,
        "bodyMd": row.try_get::<String, _>("body_md")?,
        "category": row.try_get::<String, _>("category")?,
        "replyCount": row.try_get::<i32, _>("reply_count")?,
        "viewCount": row.try_get::<i32, _>("view_count")?,
        "pinned": row.try_get::<bool, _>("pinned")?,
        "createdAt": row.try_get::<DateTime<Utc>, _>("created_at")?,
        "author": row.try_get::<Option<String>, _>("handle")?.map(|handle| json!({
            "handle": handle,
            "displayName": row.try_get::<Option<String>, _>("display_name").ok().flatten()
        }))
    })))
}

async fn list_articles(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, slug, title, summary, category, reaction_count, published_at FROM articles ORDER BY published_at DESC LIMIT 30",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "slug": row.get::<String, _>("slug"),
                "title": row.get::<String, _>("title"),
                "summary": row.get::<String, _>("summary"),
                "category": row.get::<String, _>("category"),
                "reactionCount": row.get::<i32, _>("reaction_count"),
                "publishedAt": row.get::<DateTime<Utc>, _>("published_at")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_article(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        r#"
        SELECT a.id, a.slug, a.title, a.summary, a.body_md, a.category,
               a.reaction_count, a.published_at, u.handle, u.display_name
        FROM articles a
        LEFT JOIN users u ON u.id = a.author_id
        WHERE a.slug = $1
        "#,
    )
    .bind(slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "summary": row.try_get::<String, _>("summary")?,
        "bodyMd": row.try_get::<String, _>("body_md")?,
        "category": row.try_get::<String, _>("category")?,
        "reactionCount": row.try_get::<i32, _>("reaction_count")?,
        "publishedAt": row.try_get::<DateTime<Utc>, _>("published_at")?,
        "author": row.try_get::<Option<String>, _>("handle")?.map(|handle| json!({
            "handle": handle,
            "displayName": row.try_get::<Option<String>, _>("display_name").ok().flatten()
        }))
    })))
}

async fn list_trainings(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, slug, title, description_md, difficulty, problem_count, progress_percent FROM trainings ORDER BY created_at DESC LIMIT 30",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "slug": row.get::<String, _>("slug"),
                "title": row.get::<String, _>("title"),
                "description": row.get::<String, _>("description_md"),
                "difficulty": row.get::<i16, _>("difficulty"),
                "problemCount": row.get::<i32, _>("problem_count"),
                "progressPercent": row.get::<i16, _>("progress_percent")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_training(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        "SELECT id, slug, title, description_md, difficulty, problem_count, progress_percent FROM trainings WHERE slug = $1",
    )
    .bind(slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "description": row.try_get::<String, _>("description_md")?,
        "difficulty": row.try_get::<i16, _>("difficulty")?,
        "problemCount": row.try_get::<i32, _>("problem_count")?,
        "progressPercent": row.try_get::<i16, _>("progress_percent")?
    })))
}

async fn list_courses(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, slug, title, summary, teacher_name, difficulty, lesson_count, access_mode FROM courses ORDER BY created_at DESC LIMIT 30",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "slug": row.get::<String, _>("slug"),
                "title": row.get::<String, _>("title"),
                "summary": row.get::<String, _>("summary"),
                "teacherName": row.get::<String, _>("teacher_name"),
                "difficulty": row.get::<i16, _>("difficulty"),
                "lessonCount": row.get::<i32, _>("lesson_count"),
                "accessMode": row.get::<String, _>("access_mode")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_course(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        "SELECT id, slug, title, summary, teacher_name, difficulty, lesson_count, access_mode, cover_url FROM courses WHERE slug = $1",
    )
    .bind(slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "summary": row.try_get::<String, _>("summary")?,
        "teacherName": row.try_get::<String, _>("teacher_name")?,
        "difficulty": row.try_get::<i16, _>("difficulty")?,
        "lessonCount": row.try_get::<i32, _>("lesson_count")?,
        "accessMode": row.try_get::<String, _>("access_mode")?,
        "coverUrl": row.try_get::<Option<String>, _>("cover_url")?
    })))
}

async fn list_help_articles(State(state): State<AppState>) -> ApiResult<Json<Value>> {
    let rows = sqlx::query(
        "SELECT id, slug, title, category, updated_at FROM help_articles ORDER BY category, title LIMIT 50",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "slug": row.get::<String, _>("slug"),
                "title": row.get::<String, _>("title"),
                "category": row.get::<String, _>("category"),
                "updatedAt": row.get::<DateTime<Utc>, _>("updated_at")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}

async fn get_help_article(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> ApiResult<Json<Value>> {
    let row = sqlx::query(
        "SELECT id, slug, title, category, body_md, updated_at FROM help_articles WHERE slug = $1",
    )
    .bind(slug)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "id": row.try_get::<Uuid, _>("id")?,
        "slug": row.try_get::<String, _>("slug")?,
        "title": row.try_get::<String, _>("title")?,
        "category": row.try_get::<String, _>("category")?,
        "bodyMd": row.try_get::<String, _>("body_md")?,
        "updatedAt": row.try_get::<DateTime<Utc>, _>("updated_at")?
    })))
}

#[derive(Deserialize)]
struct TicketInput {
    subject: String,
    category: String,
}

async fn create_ticket(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(input): Json<TicketInput>,
) -> ApiResult<(StatusCode, Json<Value>)> {
    let user = require_user(&state.pool, &headers).await?;
    require_csrf(&headers, &user)?;
    let idempotency_key = require_idempotency_key(&headers)?;
    if input.subject.trim().len() < 4 {
        return Err(ApiError::bad_request("工单标题至少需要 4 个字符"));
    }
    let id = Uuid::now_v7();
    let mut transaction = state.pool.begin().await?;
    if let Some(stored) =
        idempotency_lookup(&mut transaction, user.id, "ticket", &idempotency_key).await?
    {
        transaction.commit().await?;
        return Ok(stored);
    }
    sqlx::query("INSERT INTO tickets (id, user_id, subject, category) VALUES ($1, $2, $3, $4)")
        .bind(id)
        .bind(user.id)
        .bind(input.subject.trim())
        .bind(input.category.trim())
        .execute(&mut *transaction)
        .await?;
    let body = json!({"id": id, "status": "open"});
    idempotency_store(
        &mut transaction,
        user.id,
        "ticket",
        &idempotency_key,
        StatusCode::CREATED,
        &body,
    )
    .await?;
    transaction.commit().await?;
    Ok((StatusCode::CREATED, Json(body)))
}

fn require_idempotency_key(headers: &HeaderMap) -> ApiResult<String> {
    let key = headers
        .get("idempotency-key")
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .unwrap_or_default();
    if !(8..=128).contains(&key.len())
        || !key
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.' | ':'))
    {
        return Err(ApiError::bad_request(
            "写请求必须提供 8 到 128 位的 Idempotency-Key",
        ));
    }
    Ok(key.to_owned())
}

async fn idempotency_lookup(
    transaction: &mut Transaction<'_, Postgres>,
    user_id: Uuid,
    scope: &str,
    key: &str,
) -> ApiResult<Option<(StatusCode, Json<Value>)>> {
    let lock_key = format!("{user_id}:{scope}:{key}");
    sqlx::query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))")
        .bind(&lock_key)
        .execute(&mut **transaction)
        .await?;
    let row = sqlx::query_as::<_, (i16, Value)>(
        r#"
        SELECT status_code, response_body
        FROM idempotency_keys
        WHERE user_id = $1 AND scope = $2 AND key = $3
        "#,
    )
    .bind(user_id)
    .bind(scope)
    .bind(key)
    .fetch_optional(&mut **transaction)
    .await?;
    Ok(row.map(|(status, body)| {
        let status =
            StatusCode::from_u16(status as u16).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
        (status, Json(body))
    }))
}

async fn idempotency_store(
    transaction: &mut Transaction<'_, Postgres>,
    user_id: Uuid,
    scope: &str,
    key: &str,
    status: StatusCode,
    body: &Value,
) -> ApiResult<()> {
    sqlx::query(
        r#"
        INSERT INTO idempotency_keys (user_id, scope, key, status_code, response_body)
        VALUES ($1, $2, $3, $4, $5)
        "#,
    )
    .bind(user_id)
    .bind(scope)
    .bind(key)
    .bind(status.as_u16() as i16)
    .bind(body)
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

async fn admin_stats(State(state): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let user = require_user(&state.pool, &headers).await?;
    if user.role != "admin" {
        return Err(ApiError::Forbidden);
    }

    let counts = sqlx::query(
        r#"
        SELECT
          (SELECT COUNT(*) FROM users) AS users,
          (SELECT COUNT(*) FROM problems WHERE status = 'published') AS problems,
          (SELECT COUNT(*) FROM submissions) AS submissions,
          (SELECT COUNT(*) FROM judge_tasks WHERE status = 'pending') AS queued
        "#,
    )
    .fetch_one(&state.pool)
    .await?;
    Ok(Json(json!({
        "users": counts.get::<i64, _>("users"),
        "problems": counts.get::<i64, _>("problems"),
        "submissions": counts.get::<i64, _>("submissions"),
        "queued": counts.get::<i64, _>("queued")
    })))
}

async fn admin_users(State(state): State<AppState>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    let user = require_user(&state.pool, &headers).await?;
    if user.role != "admin" {
        return Err(ApiError::Forbidden);
    }
    let rows = sqlx::query(
        "SELECT id, handle, display_name, email, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 100",
    )
    .fetch_all(&state.pool)
    .await?;
    let items = rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.get::<Uuid, _>("id"),
                "handle": row.get::<String, _>("handle"),
                "displayName": row.get::<String, _>("display_name"),
                "email": row.get::<Option<String>, _>("email"),
                "role": row.get::<String, _>("role"),
                "status": row.get::<String, _>("status"),
                "createdAt": row.get::<DateTime<Utc>, _>("created_at")
            })
        })
        .collect::<Vec<_>>();
    Ok(Json(json!({"items": items})))
}
