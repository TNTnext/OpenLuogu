use crate::{
    error::{ApiError, ApiResult},
    state::AppState,
};
use argon2::{
    Argon2,
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng},
};
use axum::http::{HeaderMap, header};
use rand::Rng;
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct SessionUser {
    pub id: Uuid,
    pub handle: String,
    pub display_name: String,
    pub role: String,
    pub csrf_token: String,
}

pub fn hash_password(password: &str) -> ApiResult<String> {
    if password.len() < 8 {
        return Err(ApiError::bad_request("密码至少需要 8 个字符"));
    }

    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|_| ApiError::bad_request("密码处理失败"))
}

pub fn verify_password(password: &str, encoded: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(encoded) else {
        return false;
    };
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok()
}

pub fn random_token() -> String {
    let mut bytes = [0_u8; 32];
    rand::rng().fill(&mut bytes);
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

pub fn hash_token(token: &str) -> String {
    format!("{:x}", Sha256::digest(token.as_bytes()))
}

pub fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let cookies = headers.get(header::COOKIE)?.to_str().ok()?;
    cookies.split(';').find_map(|cookie| {
        let (key, value) = cookie.trim().split_once('=')?;
        (key == name).then(|| value.to_owned())
    })
}

pub async fn current_user(pool: &PgPool, headers: &HeaderMap) -> ApiResult<Option<SessionUser>> {
    let Some(raw_token) = cookie_value(headers, "ol_session") else {
        return Ok(None);
    };
    let token_hash = hash_token(&raw_token);

    let row = sqlx::query_as::<_, (Uuid, String, String, String, String)>(
        r#"
        SELECT u.id, u.handle, u.display_name, u.role, s.csrf_token
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'active'
        LIMIT 1
        "#,
    )
    .bind(token_hash)
    .fetch_optional(pool)
    .await?;

    Ok(
        row.map(|(id, handle, display_name, role, csrf_token)| SessionUser {
            id,
            handle,
            display_name,
            role,
            csrf_token,
        }),
    )
}

pub async fn require_user(pool: &PgPool, headers: &HeaderMap) -> ApiResult<SessionUser> {
    current_user(pool, headers)
        .await?
        .ok_or(ApiError::Unauthorized)
}

pub fn require_csrf(headers: &HeaderMap, user: &SessionUser) -> ApiResult<()> {
    let supplied = headers
        .get("x-csrf-token")
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default();
    if supplied == user.csrf_token {
        Ok(())
    } else {
        Err(ApiError::Forbidden)
    }
}

pub async fn create_session(state: &AppState, user_id: Uuid) -> ApiResult<(String, String)> {
    let raw_token = random_token();
    let csrf_token = random_token();
    let session_id = Uuid::now_v7();
    sqlx::query(
        r#"
        INSERT INTO sessions (id, user_id, token_hash, csrf_token, expires_at)
        VALUES ($1, $2, $3, $4, now() + interval '30 days')
        "#,
    )
    .bind(session_id)
    .bind(user_id)
    .bind(hash_token(&raw_token))
    .bind(&csrf_token)
    .execute(&state.pool)
    .await?;

    Ok((raw_token, csrf_token))
}

pub async fn delete_session(pool: &PgPool, headers: &HeaderMap) -> ApiResult<()> {
    if let Some(raw_token) = cookie_value(headers, "ol_session") {
        sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
            .bind(hash_token(&raw_token))
            .execute(pool)
            .await?;
    }
    Ok(())
}

pub fn session_headers(token: &str, csrf: &str) -> HeaderMap {
    let mut headers = HeaderMap::new();
    let secure = if std::env::var("APP_BASE_URL")
        .map(|value| value.starts_with("https://"))
        .unwrap_or(false)
    {
        "; Secure"
    } else {
        ""
    };
    if let Ok(value) =
        format!("ol_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000{secure}")
            .parse()
    {
        headers.append(header::SET_COOKIE, value);
    }
    if let Ok(value) =
        format!("ol_csrf={csrf}; Path=/; SameSite=Lax; Max-Age=2592000{secure}").parse()
    {
        headers.append(header::SET_COOKIE, value);
    }
    headers
}

pub fn clear_session_headers() -> HeaderMap {
    let mut headers = HeaderMap::new();
    if let Ok(value) = "ol_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0".parse() {
        headers.append(header::SET_COOKIE, value);
    }
    if let Ok(value) = "ol_csrf=; Path=/; SameSite=Lax; Max-Age=0".parse() {
        headers.append(header::SET_COOKIE, value);
    }
    headers
}
