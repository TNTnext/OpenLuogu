# OpenLuogu 框架说明

本文说明 OpenLuogu v0.1 的实际工程结构、请求链路、前端镜像复用方式和后续扩展边界。
产品范围以 [`PRD.md`](PRD.md) 为准，工程纪律以根目录 [`AGENTS.md`](../AGENTS.md) 为准。

## 1. 设计结论

OpenLuogu 的前端基线是用户提供的洛谷桌面镜像。`apps/web/mirror/site/pages/`
保存了从镜像中清理出来的 21 个完整 HTML 页面，页面主体、CSS 类名、卡片、表格、
顶栏、侧栏和字体层级都来自这些文件。

Node.js 不重新绘制页面，也不把镜像 HTML 当作静态壳后清空 `main`。请求到达时，
适配层先读取对应页面，再通过 `src/mirror-view.mjs` 在原有 DOM 中替换标题、列表行、
题面、表单、会话状态和链接。这样既能显示 Rust API 的真实数据，也能保留镜像的
视觉结构。

Rust API 是唯一业务写入口，独立 Judge worker 负责多语言评测。浏览器不连接
PostgreSQL，Web 进程也不持有数据库凭据。

```mermaid
flowchart LR
  B[桌面浏览器] --> W[Node.js 22<br/>镜像页面 + 字段注入]
  W -->|/api/v1 与 Cookie| A[Rust Axum API]
  A --> P[(PostgreSQL)]
  J[Rust Judge Worker] -->|任务租约 / 结果回写| P
  J --> S[bubblewrap 沙箱]
  S --> L[C / C++ / Rust / Go / Java / Python / PyPy / Node]
```

## 2. 技术栈

| 层 | 选型 |
|---|---|
| Web UI | 用户提供的完整桌面镜像页面、CSS 和本地资源 |
| Web 运行时 | Node.js 22、原生 `node:http`、ES Modules |
| DOM 适配 | Cheerio、`patchMirrorPage`、渐进增强原生 JavaScript |
| 内容渲染 | Markdown-It、KaTeX |
| API | Rust stable、Axum 0.8、Tokio、Serde |
| 数据库 | PostgreSQL 16/17、SQLx 0.8 |
| Judge | Rust worker、bubblewrap、系统语言工具链 |
| 测试 | Node test runner、Playwright、Cargo test |
| 包管理 | pnpm 10 + Cargo workspace |
| 部署 | Ubuntu 原生进程、systemd、清华 TUNA 软件源 |

`apps/web` 不是 React、Vue 或 Next.js 项目。`pnpm build` 只验证镜像页面、资源、
Node 入口和脚本语法，不生成另一套客户端应用。

## 3. 目录与职责

```text
apps/web/
├─ mirror/
│  ├─ manifest.json             # 21 个 @page/* 页面索引
│  ├─ provenance.json           # 来源 URL、输出文件和 SHA-256
│  ├─ site/pages/               # 清理后的完整镜像 HTML
│  └─ assets/                   # 本地 CSS、图片、字体与 SVG
├─ public/                      # OpenLuogu 自有 logo、补丁 CSS/JS
├─ scripts/
│  ├─ import-mirror.mjs         # 重新导入、清理、哈希参考镜像
│  ├─ build.mjs                 # 镜像与入口完整性检查
│  ├─ check.mjs                 # 模块语法与 manifest 检查
│  ├─ lint.mjs                  # 远程资源、旧域名和敏感残留检查
│  └─ screenshots.mjs           # 生成三张真实桌面预览图
├─ src/
│  ├─ server.mjs                # HTTP 入口、路由分发、API 代理
│  ├─ data.mjs                  # manifest、页面读取、会话和 API 请求
│  ├─ routes.mjs                # canonical path 与旧路由别名
│  ├─ html.mjs                  # 镜像清理、导航、品牌和页面装配
│  ├─ mirror-view.mjs           # 在各页面已有 DOM 中注入真实字段
│  ├─ markdown.mjs              # Markdown/LaTeX 与 sanitizer
│  └─ config.mjs                # 端口、API 地址、语言和 MIME
└─ tests/
   ├─ html.test.mjs             # 镜像结构、字段注入和表单测试
   ├─ mirror.test.mjs           # 页面、资源和清理结果测试
   ├─ routes.test.mjs           # 路径规范化测试
   └─ e2e/smoke.spec.mjs        # 桌面 Playwright 烟测

crates/api/                     # Axum API、认证、SQL、seed
crates/domain/                  # 领域 DTO 与语言矩阵
crates/judge/                   # 队列领取、编译、沙箱执行、结果回写
migrations/                     # 只追加的 PostgreSQL migration
scripts/                        # TUNA、API/Judge 烟测和运行辅助脚本
```

## 4. 页面请求链路

以题面为例：

```text
GET /problem/A1000
  -> canonicalPath
  -> sessionContext(cookie)
  -> GET Rust /api/v1/me
  -> GET Rust /api/v1/problems/A1000
  -> mirrorPageKey("/problem/A1000") = "@page/problem-detail"
  -> readMirrorPage("@page/problem-detail")
  -> cleanDocument
  -> rewriteNavigation + applyBrand + applySession
  -> patchMirrorPage(pageKey, data, context)
  -> sendHtml
```

`patchMirrorPage` 不做整页重绘。它沿用页面的 `.header-card`、`.sidebar-container`、
`.l-card.problem`、`.list-wrap.table.border`、`.row-wrap` 等节点，替换节点内文本、
链接、列表行、题目样例和表单属性。页面没有对应数据时显示结构化错误或空状态。

镜像页中的远程脚本、iframe、`noscript`、刷新标签、旧 CSRF 元数据、抓取账号、
手机导航和失效入口在导入阶段被清理。运行时再移除所有旧脚本，只加载本站的
`/assets/openluogu.css` 和 `/assets/openluogu.js`。

## 5. 21 个镜像页面

`mirror/manifest.json` 当前登记以下页面：

| 页面键 | 主要用途 |
|---|---|
| `@page/home` | 首页、比赛和讨论摘要 |
| `@page/problem-list` | 题库与“有题”入口 |
| `@page/problem-detail` | 题面、样例与提交标签页 |
| `@page/contest-list` | 比赛列表 |
| `@page/contest-detail` | 比赛详情 |
| `@page/discussion-list` | 讨论列表 |
| `@page/discussion-detail` | 讨论详情 |
| `@page/article-list` | 文章广场 |
| `@page/article-detail` | 文章详情 |
| `@page/training-list` | 训练题单列表 |
| `@page/training-detail` | 训练详情 |
| `@page/record-list` | 评测记录 |
| `@page/record-detail` | 评测详情 |
| `@page/class` | 网校首页 |
| `@page/class-detail` | 课程详情 |
| `@page/help` | 帮助中心与帮助文章 |
| `@page/ticket` | 工单 |
| `@page/auth` | 登录与注册 |
| `@page/user` | 个人中心 |
| `@page/admin` | 管理后台 |
| `@page/api` | 开放 API 页面 |

路由可以通过别名复用最接近的页面，但不得为每个详情页再复制一套独立的视觉模板。
只维护桌面端；页面最小宽度为 `1240px`，验收视口为 `1440×900`。

## 6. 渐进增强交互

`apps/web/public/openluogu.js` 只负责镜像页面本身无法提供的功能：

- 登录/注册、错误提示和站内跳转。
- 提交编辑器草稿、语言绑定、代码模板、提交与结果轮询。
- “题目描述 / 提交答案”标签页切换。
- 工单创建和幂等键。
- 用户菜单、退出登录和 toast。

所有关键阅读内容已在服务端 HTML 中输出。JavaScript 加载失败时，用户仍然可以阅读
题目、比赛、社区、课程和帮助文档；写操作会明确显示登录或错误状态。

## 7. 写入与判题链路

### 7.1 写入代理

```text
浏览器 -> Node /api/v1/*
       -> 转发 Cookie、x-csrf-token、Idempotency-Key
       -> Rust API
       -> PostgreSQL 事务
       -> Set-Cookie / JSON 返回
```

Node 只做请求体上限、超时、请求头白名单和错误降级，不解释角色权限。角色、CSRF、
资源归属和事务一致性全部在 Rust API 判断。

### 7.2 提交与判题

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
  -> 读取测试点，编译一次，逐个运行
  -> 写 judge_case_results + submissions + task completed
```

测试点按 `(submission_id, case_ordinal)` 幂等回写。worker 崩溃后，过期租约可以重新
领取；管理员重测会创建新 attempt，保留旧结果用于审计。

## 8. 安全边界

### Web

- 响应带 CSP、COOP、X-Frame-Options、nosniff、Referrer-Policy 和 Permissions-Policy。
- 只允许本站脚本、样式、图片和连接，不加载第三方统计或远程 CDN。
- 路径解析拒绝空字节和 `../`，静态资源只能从镜像与 public 根目录读取。
- 代理请求体默认上限 2 MiB，API 请求默认 8 秒超时。
- 草稿只存在浏览器 localStorage，不放 Cookie、Token 或 CSRF 值。

### API

- 密码使用 Argon2id。
- 会话 Token 存哈希；HttpOnly、SameSite=Lax，生产 HTTPS 启用 Secure。
- 写请求校验 Cookie、会话和 CSRF。
- 管理路由在服务端检查管理员角色。
- SQL 使用参数绑定，列表有稳定排序和上限。
- 错误统一返回稳定 `code`、`message` 和 `requestId`。

### Judge

- 每次任务使用独立临时目录。
- bubblewrap 绑定只读系统路径，建立隔离的 `/proc`、`/dev` 和临时目录。
- `--unshare-net` 禁止网络访问。
- RLIMIT 限制 CPU、地址空间、进程数、文件大小和打开文件数。
- 标准输出有上限，编译输出有摘要上限。
- 生产环境仍需独立判题主机、cgroup v2、seccomp/Landlock/nsjail 和逃逸测试。

## 9. API 与数据

成功响应返回资源对象或：

```json
{
  "items": [],
  "nextCursor": null
}
```

错误响应：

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

核心数据表包括 `users`、`sessions`、`problems`、`problem_samples`、
`problem_test_cases`、`submissions`、`judge_tasks`、`judge_case_results`、
`contests`、`discussions`、`articles`、`trainings`、`courses`、`help_articles`、
`tickets`、`notifications`、`audit_logs` 和 `idempotency_keys`。

Migration 由 SQLx 在 API 启动时执行；合并且部署后的 migration 只追加不改写。

## 10. 部署拓扑

### 开发

```text
127.0.0.1:3000  Node Web
127.0.0.1:8080  Rust API
本机             Judge worker
127.0.0.1:5432  PostgreSQL
```

### 单机生产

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

Rust API、PostgreSQL 和 Judge 不应直接暴露公网。容器化、Kubernetes 和多机判题
属于后续阶段，不属于 v0.1 的部署前置条件。

## 11. 测试结构

- Node 单测检查 21 个页面、108 个资源、镜像节点、字段注入、表单和 sanitizer。
- Playwright 检查首页、题库、题面、比赛、讨论、文章、训练、网校、帮助、工单和
  API 页面；访客访问 `/admin` 必须返回 403。
- Rust 检查语言解析、API 编译、Clippy、migration 和判题状态。
- 系统烟测覆盖登录、幂等提交、AC/WA/TLE/RE/CE 状态矩阵。

## 12. 新增页面

1. 先确认用户是否提供了对应镜像页面。
2. 在 `apps/web/scripts/import-mirror.mjs` 增加来源路由并重新导入。
3. 在 `mirror-view.mjs` 中选择该页面已有节点注入字段。
4. 在 `server.mjs` 增加 API 聚合，不新增另一套页面模板。
5. 添加 Node 单测、桌面 E2E 和真实截图。
6. 更新 manifest、provenance 和文档。

## 13. 当前限制

- 管理后台目前是镜像视觉上的只读概览，编辑和审核仍在路线图。
- 比赛报名、榜单、封榜、答疑和虚拟参赛仍是后续里程碑。
- 社区写操作、通知和审核队列仍是后续里程碑。
- 训练进度、课程章节、权益和支付仍是后续里程碑。
- OpenAPI 目前是基础路径清单，完整类型驱动契约和 SDK 在后续版本提供。
- 生产沙箱仍需进一步加固；当前实现适合本地开发和预发布验证。

这些限制必须与 README、Release 和 UI 状态保持一致，不能用静态假数据掩盖未完成能力。
