# OpenLuogu API

OpenLuogu 的业务 API 使用 Rust、Axum 和 PostgreSQL。公开入口前缀为 `/api/v1`，时间使用 UTC RFC 3339，JSON 字段使用 `camelCase`。

运行中的 OpenAPI 入口：

```text
http://127.0.0.1:8080/api/v1/openapi.json
```

当前 `/api/v1/openapi.json` 提供可浏览的基础路径清单；完整的请求体、响应体、错误码和客户端生成将在 1.0 阶段迁移到 Rust 类型驱动的 OpenAPI。

## Endpoints

| Method | Path | 认证 | 说明 |
|---|---|---|---|
| `GET` | `/health/live` | 否 | 进程存活检查 |
| `GET` | `/health/ready` | 否 | PostgreSQL 就绪检查 |
| `GET` | `/api/v1/meta` | 否 | 名称、版本和支持语言 |
| `POST` | `/api/v1/auth/register` | 否 | 注册并创建会话 |
| `POST` | `/api/v1/auth/login` | 否 | 登录并返回 CSRF Token |
| `POST` | `/api/v1/auth/logout` | 会话 | 删除当前会话 |
| `GET` | `/api/v1/me` | 可选 | 当前用户与 CSRF Token |
| `GET` | `/api/v1/problems` | 否 | 题目列表与筛选 |
| `GET` | `/api/v1/problems/{slug}` | 可选 | 题目详情 |
| `POST` | `/api/v1/problems/{slug}/submissions` | 会话 + CSRF | 创建提交 |
| `GET` | `/api/v1/submissions` | 会话 | 当前用户提交列表 |
| `GET` | `/api/v1/submissions/{id}` | 会话 | 提交和测试点结果 |
| `GET` | `/api/v1/contests` | 否 | 比赛列表 |
| `GET` | `/api/v1/contests/{slug}` | 否 | 比赛详情 |
| `GET` | `/api/v1/discussions` | 否 | 讨论列表 |
| `GET` | `/api/v1/discussions/{id}` | 否 | 讨论详情 |
| `GET` | `/api/v1/articles` | 否 | 文章列表 |
| `GET` | `/api/v1/articles/{slug}` | 否 | 文章详情 |
| `GET` | `/api/v1/trainings` | 否 | 训练列表 |
| `GET` | `/api/v1/trainings/{slug}` | 否 | 训练详情 |
| `GET` | `/api/v1/courses` | 否 | 课程列表 |
| `GET` | `/api/v1/courses/{slug}` | 否 | 课程详情 |
| `GET` | `/api/v1/help/articles` | 否 | 帮助文章 |
| `GET` | `/api/v1/help/articles/{slug}` | 否 | 帮助文章详情 |
| `POST` | `/api/v1/tickets` | 会话 + CSRF | 创建工单 |
| `GET` | `/api/v1/admin/stats` | 管理员 | 管理统计 |
| `GET` | `/api/v1/admin/users` | 管理员 | 用户列表 |

## Authentication

浏览器登录成功后，API 设置 HttpOnly 会话 Cookie，并在 JSON 中返回 `csrfToken`。后续写请求必须同时携带 Cookie 和：

```http
x-csrf-token: <token>
```

访问令牌、Cookie 和 CSRF Token 不应写入 localStorage、日志或 Git。

## Problem list

```bash
curl 'http://127.0.0.1:8080/api/v1/problems?q=A1000&difficulty=1&limit=20'
```

响应：

```json
{
  "items": [
    {
      "id": "019b0000-0000-7000-8000-000000001000",
      "slug": "A1000",
      "title": "A+B Problem",
      "difficulty": 1,
      "tags": ["入门", "模拟"],
      "status": "published",
      "acceptanceRate": null
    }
  ]
}
```

## Create submission

```bash
curl -b cookies.txt \
  -H 'content-type: application/json' \
  -H 'x-csrf-token: YOUR_CSRF_TOKEN' \
  -d '{
    "language": "cpp17",
    "sourceCode": "#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}"
  }' \
  http://127.0.0.1:8080/api/v1/problems/A1000/submissions
```

查询提交：

```bash
curl -b cookies.txt \
  http://127.0.0.1:8080/api/v1/submissions/SUBMISSION_ID
```

## Errors

错误响应目标格式：

```json
{
  "error": {
    "code": "PROBLEM_NOT_FOUND",
    "message": "题目不存在",
    "details": {},
    "requestId": "019ab0c8-7c60-7000-8b6e-019df67c28e0"
  }
}
```

完整工程约束见 [AGENTS.md](../../AGENTS.md)，使用与部署步骤见 [USER_GUIDE](../USER_GUIDE.md)。
