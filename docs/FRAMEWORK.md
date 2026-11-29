# OpenLuogu 框架说明

本文描述 OpenLuogu v0.1 的实际结构、数据流、模块边界和后续演进方式。
产品范围见 [`PRD.md`](PRD.md)，开发与部署步骤见 [`USER_GUIDE.md`](USER_GUIDE.md)。

## 1. 设计结论

OpenLuogu 不使用新的 SPA 重写前端。用户提供的桌面镜像 HTML/CSS 是视觉基线，
Node.js 进程读取镜像壳、清理不安全内容、注入服务端渲染的数据，再由浏览器中的
少量原生 JavaScript 完成渐进增强。Rust API 负责业务、权限和持久化，
独立 Judge worker 负责多语言评测。

```mermaid
flowchart LR
  B[桌面浏览器] --> W[Node.js 22 Web]
  W -->|/api/v1| A[Rust Axum API]
  A --> P[(PostgreSQL)]
  J[Rust Judge Worker] -->|SKIP LOCKED / 租约| P
  J --> S[bubblewrap 沙箱]
  S --> L[C/C++/Rust/Go/Java/Python/PyPy/Node]
```

这套结构有四个明确边界：

1. 浏览器只访问 Web。
2. Web 只访问 Rust API，不连接 PostgreSQL。
3. Rust API 是业务写入口。
4. Judge worker 不开放公网端口，只消费任务并回写结果。

## 2. 技术栈

| 层 | 选型 |
|---|---|
| Web UI | 用户提供的桌面镜像 HTML/CSS |
| Web 运行时 | Node.js 22、原生 `node:http`、ES Modules |
| 内容渲染 | Cheerio、Markdown-It、KaTeX |
| API | Rust stable、Axum 0.8、Tokio、Serde |
| 数据库 | PostgreSQL、SQLx 0.8 |
| Judge | Rust worker、bubblewrap、语言工具链 |
| 测试 | Node test runner、Playwright、Cargo test |
| 包管理 | pnpm 10 + Cargo workspace |
| 部署 | Ubuntu 原生 systemd 进程，TUNA 软件源 |

`apps/web` 不包含 Next.js、React、Vue 或前端构建产物。`pnpm build` 只执行
静态检查并验证镜像壳、资源与入口可用。

## 3. 目录与职责

```text
apps/web/
├─ mirror/
│  ├─ manifest.json           # 14 个桌面壳索引
│  ├─ provenance.json         # 导入资源来源与 SHA-256
│  ├─ site/shells/            # 清理后的桌面 HTML
│  └─ assets/                 # 本地 CSS、字体和图片
├─ public/                    # OpenLuogu 自有 logo、CSS、JS、头像占位
├─ scripts/
│  ├─ import-mirror.mjs       # 重新导入和清理参考镜像
│  ├─ build.mjs               # 构建前完整性检查
│  ├─ check.mjs               # JS 语法与资源检查
│  ├─ lint.mjs                # 禁止远程脚本和遗留链接
│  └─ screenshots.mjs         # 生成三张桌面预览图
├─ src/
│  ├─ server.mjs              # HTTP 入口、路由分发、API 代理
│  ├─ data.mjs                # 镜像读取、API 请求、会话上下文
│  ├─ routes.mjs              # canonical path 与旧路由别名
│  ├─ html.mjs                # 镜像 DOM 清理、导航与会话注入
│  ├─ templates.mjs           # 各业务页面的主体 HTML
│  ├─ markdown.mjs            # Markdown/LaTeX 与 sanitizer
│  └─ config.mjs              # 端口、API 地址、语言和 MIME
└─ tests/
   ├─ *.test.mjs              # Node 单元测试
   └─ e2e/smoke.spec.mjs      # Playwright 桌面 E2E

crates/api/                    # Axum API、认证、路由、seed
crates/domain/                 # 领域 DTO 和语言矩阵
crates/judge/                  # 队列领取、编译、沙箱执行、结果回写
migrations/                    # 初始 schema、积分修正、幂等键
scripts/                       # TUNA、API 烟测、Judge 状态矩阵
```

## 4. 请求流程

### 4.1 页面请求

```text
GET /problem/A1000
  -> canonicalPath
  -> sessionContext(cookie) -> GET Rust /api/v1/me
  -> GET Rust /api/v1/problems/A1000
  -> problemDetailPage
  -> readMirrorPage("@shell/problem-detail")
  -> cleanDocument
  -> rewriteNavigation + applyBrand + applySession
  -> inject page content into existing main
  -> add CSP-compatible OpenLuogu assets
```

镜像壳中的远程脚本、iframe、`noscript`、`meta refresh`、旧 CSRF 标签和内联事件在
`html.mjs` 中移除。随后添加本地 `/assets/openluogu.css` 与
`/assets/openluogu.js`，页面正文渲染到镜像已有的 `main` 容器。

### 4.2 写入请求

```text
浏览器 -> Node /api/v1/*
       -> 转发 Cookie、CSRF、Idempotency-Key
       -> Rust API
       -> PostgreSQL 事务
       -> Set-Cookie / JSON 返回浏览器
```

Node 代理不解释业务权限，只做大小限制、超时、请求头白名单和错误降级。
角色、CSRF、资源归属和事务一致性全部在 Rust API 判断。

### 4.3 判题请求

```text
POST /api/v1/problems/A1000/submissions
  -> 校验会话、CSRF、幂等键、语言和题目
  -> INSERT submissions
  -> INSERT judge_tasks
  -> INSERT idempotency_keys
  -> COMMIT

Judge worker
  -> 恢复过期 running 租约
  -> FOR UPDATE SKIP LOCKED 领取 pending 任务
  -> status=running, lease_until=now()+120s
  -> 读取全部测试点
  -> 编译一次，逐测试点运行
  -> 事务写 judge_case_results + submissions + task completed
```

同一提交测试点使用 `(submission_id, case_ordinal)` 唯一键覆盖，任务结果回写不会
重复产生重复测试点记录。worker 崩溃后，过期租约可重新进入队列。

## 5. 镜像前端层

### 5.1 壳层选择

`routes.mjs` 先处理别名，`html.mjs` 再将路径映射到以下 14 个壳：

| 壳 | 用于 |
|---|---|
| `home` | 首页 |
| `problem-list` | 题库、有题 |
| `problem-detail` | 题目详情 |
| `contest-list` | 比赛列表 |
| `contest-detail` | 比赛详情 |
| `discussion-list` | 讨论列表 |
| `discussion-detail` | 讨论详情 |
| `article-list` | 文章列表 |
| `article-detail` | 文章详情 |
| `training-list` | 训练列表与详情 |
| `record-list` | 记录列表与详情 |
| `class` | 网校 |
| `help` | 帮助中心 |
| `ticket` | 工单 |

详情页不必复制完整 HTML，而是复用最接近的壳。这样可以持续保持镜像的布局密度，
也减少壳层分叉。

### 5.2 清理与品牌化

- 删除所有 `<script>`，只加载 OpenLuogu 自有脚本。
- 删除远程 CSS、预加载、刷新标签和 CSRF 元数据。
- 远程图片替换为本地占位或记录资源。
- 站内链接移除 `target="_blank"`。
- 站点 logo、favicon、标题、描述和版权替换为 OpenLuogu。
- 移动导航节点被移除，`body` 加 `ol-desktop`。
- 管理员登录后才在侧栏出现管理入口。

### 5.3 渐进增强

`openluogu.js` 处理：

- 登录/注册表单与错误提示。
- 提交编辑器草稿、语言模板、提交和结果轮询。
- 工单创建和幂等键。
- 用户菜单与退出。
- API 错误 toast。

所有关键内容在 JavaScript 执行前已由服务端渲染。脚本不可用时，用户仍能阅读页面。

## 6. 安全边界

### 6.1 Web

- 响应头包含 CSP、COOP、X-Frame-Options、nosniff、Referrer-Policy 和 Permissions-Policy。
- CSP 不允许远程脚本源。
- 代理请求体默认上限 2 MiB。
- API 请求超时默认 8 秒，失败返回 502/504 结构化响应。
- 路径解析拒绝空字节和 `../`，资源只能从镜像与 public 根目录读取。
- 持久化草稿只存在浏览器 localStorage，不存 Token。

### 6.2 API

- 登录使用 Argon2id。
- 会话 token 存哈希；CSRF token 与会话绑定。
- 写请求验证 Cookie、会话和 CSRF。
- CORS 仅允许配置的 Web 来源并允许凭据。
- SQL 使用绑定参数。
- 管理员路由在服务端校验 `role=admin`。
- 错误统一为稳定结构和 request ID。

### 6.3 Judge

- 每次任务建立独立临时目录。
- bubblewrap 绑定只读系统目录，建立隔离 `/proc`、`/dev` 和临时目录。
- 使用 `--unshare-net` 禁网。
- 运行时用 RLIMIT 限制 CPU、地址空间、进程数、文件大小和打开文件数。
- 标准输出有上限。
- 编译超时 15 秒，输出摘要上限 64 KiB。
- 运行阶段 SIGKILL 归为 MLE；系统级异常归为 `system_error`。

当前实现适合单机开发和预发布验证。公网生产环境仍需独立判题主机、cgroup v2、
seccomp/Landlock/nsjail 和持续逃逸测试。

## 7. API 设计

### 7.1 响应

成功：

```json
{
  "items": []
}
```

失败：

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "请先登录",
    "requestId": "019ab0c8-7c60-7000-8b6e-019df67c28e0"
  }
}
```

### 7.2 会话

`POST /api/v1/auth/login` 返回：

```json
{
  "user": {
    "id": "...",
    "handle": "admin",
    "displayName": "OpenLuogu Admin",
    "role": "admin",
    "avatarUrl": null
  },
  "csrfToken": "..."
}
```

浏览器不将 token 写入 localStorage。Node 在服务端通过 Cookie 获取
`/api/v1/me`，将非敏感会话信息嵌入页面 bootstrap。

### 7.3 幂等

提交和工单在 PostgreSQL 使用：

```text
PRIMARY KEY (user_id, scope, key)
```

保存状态码和响应 JSON。同一用户在同一 scope 重复使用幂等键时，API 返回第一次
保存的结果，不再次创建资源。

## 8. 数据库

### 8.1 核心表

| 表 | 职责 |
|---|---|
| `users` | 账号、显示名、角色、状态 |
| `sessions` | token 哈希、CSRF、过期时间 |
| `problems` | 题面、限制、标签、发布状态 |
| `problem_samples` | 样例 |
| `problem_test_cases` | 测试点、期望输出、分值 |
| `submissions` | 语言、源码、汇总结果 |
| `judge_tasks` | 队列、状态、租约、worker |
| `judge_case_results` | 每测试点状态、耗时、内存、摘要 |
| `contests` | 比赛元信息 |
| `discussions` | 讨论 |
| `articles` | 文章 |
| `trainings` | 训练题单 |
| `courses` | 课程 |
| `help_articles` | 帮助文档 |
| `tickets` | 工单 |
| `notifications` | 站内通知 |
| `audit_logs` | 管理审计 |
| `idempotency_keys` | 写请求幂等响应 |

### 8.2 Migration

`sqlx::migrate!` 在 API 启动时执行。已部署 migration 不改写，变更通过新文件追加。
空库与上一版本快照都应通过备份恢复测试后再发布。

## 9. 部署拓扑

### 9.1 开发

```text
127.0.0.1:3000  Node Web
127.0.0.1:8080  Rust API
本机             Judge worker
127.0.0.1:5432  PostgreSQL
```

### 9.2 单机生产

```text
Caddy :443
├─ /            -> Node Web :3000
├─ /api/v1/*    -> Rust API :8080（可选直连）
└─ /health/*    -> Rust API

systemd:
├─ openluogu-api
├─ openluogu-web
└─ openluogu-judge
```

Rust API、PostgreSQL 和 Judge 不应直接暴露公网。Judge 建议使用独立低权限用户。

### 9.3 TUNA

`scripts/configure-ubuntu-tuna.sh` 配置 Ubuntu APT；
`scripts/install-node-tuna.sh` 从 TUNA 下载 Node.js 并校验 SHA-256；
`scripts/use-tuna-env.sh` 为 rustup 与 Node 设置镜像环境变量。

## 10. 可观测性

- Rust API 和 Judge 使用 `tracing` 输出 JSON 日志。
- HTTP 日志记录方法、路径、状态和延迟，不记录 Cookie、密码或源码。
- 关键事件包括登录失败、管理员访问、提交创建、任务领取、任务完成与失败。
- 后续接入 Prometheus 指标：请求量、延迟、队列深度、租约过期、判题状态与语言耗时。
- 健康检查：`/health/live` 与 `/health/ready`。

## 11. 测试结构

### Node 单元测试

- 路由别名和 canonical path。
- 镜像壳存在和资源路径。
- HTML 清理、品牌化和会话状态。
- Markdown/LaTeX 与 sanitizer。

### Playwright

- 11 个桌面主路由返回 200。
- 页面有 `body.ol-desktop` 和 `main`。
- 无远程脚本，站内链接不强制新窗口。
- 访客 `/admin` 返回 403。
- 最小宽度不低于 1240px。

### Rust

- 领域语言解析。
- API 编译和 Clippy。
- 数据库 migration。
- 提交幂等由烟测验证。

### 系统烟测

- `scripts/smoke-api.sh`：健康检查、登录、幂等提交、AC。
- `scripts/smoke-judge.sh`：AC、WA、TLE、RE、CE。

## 12. 扩展方式

### 新增页面

1. 在 `routes.mjs` 添加 alias 或 canonical 规则。
2. 在 `templates.mjs` 生成业务主体。
3. 在 `server.mjs` 添加 API 聚合。
4. 在 `html.mjs` 选择最接近的镜像壳。
5. 添加 Node 单测、桌面 E2E 和截图。

### 新增 API

1. 先在 PRD 或 ADR 定义行为和权限。
2. 定义显式请求/响应 DTO。
3. migration 只为新 schema 需求追加。
4. handler 负责鉴权、反序列化和映射，业务在事务服务中完成。
5. 更新 Web 客户端、烟测和 OpenAPI。

### 新增语言

1. 在 `crates/domain` 添加语言 ID。
2. 在 Judge 添加固定编译器/运行命令。
3. 在 Web 语言列表增加显示名。
4. 更新安装脚本、文档和状态矩阵。
5. 用资源限制、编译失败和运行测试验证。

## 13. 当前限制

- OpenAPI JSON 仍是最小入口，不是完整自动生成契约。
- 管理后台只读。
- 课程、比赛、社区和训练大多为浏览基础版。
- 判题队列存储在 PostgreSQL，适合单机；多实例需要独立调度与可观测性。
- 当前沙箱需要进一步生产加固。
- 无完整搜索、通知中心、邮件、对象存储和支付。

这些限制必须在 README、Release 和 UI 中保持一致，不得用静态假数据掩盖。
