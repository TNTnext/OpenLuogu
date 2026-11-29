# OpenLuogu 框架说明

## 1. 文档目的

本文描述 OpenLuogu 的系统框架、模块边界、关键数据流、前端复刻方式、Rust 后端结构、多语言判题链路和原生部署拓扑。

范围约束：

- 前端以 `luogu-mirror-20261129.zip` 为像素级视觉基线。
- 管理后台复用同一套 UI 组件。
- 当前运行和部署不依赖容器。
- 判题使用 Linux 原生隔离能力，支持多语言和高并发。

### 1.1 当前代码落地

```text
apps/web/                 Next.js 页面、SSR、管理后台路由和 BFF 重写
packages/ui/              页面壳、共享数据展示、编辑器与全站样式
crates/api/               Axum 路由、认证、会话、内容 API 和种子数据
crates/domain/            语言矩阵与领域基础类型
crates/judge/             队列消费、bubblewrap 执行器和判题状态回传
migrations/               PostgreSQL schema
scripts/                  TUNA、烟测和本地启动辅助
docs/                     PRD、框架、API、部署和使用说明
```

当前管理后台以 `/admin` 路由并入 `apps/web`，通过 `packages/ui` 复用前台页面壳和卡片体系。后续若后台模块数量增长，可拆分为独立入口，但必须保持相同组件来源。

当前已落地的在线链路由 Next.js Server Component 读取 Cookie 并请求 Rust `/api/v1`；浏览器写请求通过 Next.js rewrite 转发到 Rust，不直接访问 PostgreSQL。文中标注为目标的 SSE、支付、Webhook、多节点调度和完整 OpenAPI 生成属于 1.0 设计，不应被理解成 v0.1 已交付能力。

## 2. 总体架构

```text
┌──────────────────────────────────────────────────────────────┐
│ Browser                                                      │
│ 前台 / 管理后台 / 开放 API 客户端                             │
└──────────────────────────────┬───────────────────────────────┘
                               │ HTTPS
┌──────────────────────────────▼───────────────────────────────┐
│ Caddy 或 Nginx                                               │
│ TLS、压缩、静态资源、反向代理、上传大小限制                     │
└───────────────┬───────────────────────────────┬───────────────┘
                │                               │
┌───────────────▼──────────────┐  ┌─────────────▼────────────────┐
│ Next.js Web                  │  │ Rust API                     │
│ Node.js 22                   │  │ Axum + Tokio + SQLx          │
│ SSR、页面、BFF 聚合、SSE     │  │ 业务、权限、OpenAPI、Webhook │
└───────────────┬──────────────┘  └─────────────┬────────────────┘
                │ /api/v1                       │
                └───────────────────────────────┤
                                                │
                         ┌──────────────────────┴───────────────────┐
                         │ PostgreSQL 17                            │
                         │ 业务数据、任务队列、审计、全文检索         │
                         └──────────────────────┬───────────────────┘
                                                │
                         ┌──────────────────────▼───────────────────┐
                         │ Rust Judge Scheduler                     │
                         │ 领取任务、租约、公平调度、心跳和结果回传   │
                         └──────────────────────┬───────────────────┘
                                                │
                         ┌──────────────────────▼───────────────────┐
                         │ Rust Judge Runner                        │
                         │ namespace + cgroup + seccomp + Landlock  │
                         │ 多语言编译器与运行器                      │
                         └──────────────────────────────────────────┘

本地内容寻址存储：上传文件、源码、测试数据、检查器
Prometheus 指标 + JSON 日志
```

核心原则：

1. 模块化单体优先，减少开发和原生部署复杂度。
2. PostgreSQL 是唯一业务事实来源。
3. Web 不直接连接数据库。
4. 判题链路与在线请求链路隔离。
5. 首版不依赖消息中间件，使用 PostgreSQL 事务队列。
6. 容器不是运行前置条件。

## 3. 进程与职责

### 3.1 `openluogu-web`

技术：Node.js 22、TypeScript、Next.js App Router、React。

职责：

- 前台和管理后台 SSR。
- 页面路由与布局。
- 服务端聚合请求，减少浏览器请求数。
- 会话 Cookie 透传。
- 提交状态 SSE 代理。
- 静态资源缓存策略。
- Markdown/LaTeX 的服务端渲染与前端 hydration。

非职责：

- 不直接连接 PostgreSQL。
- 不执行判题。
- 不存放业务权限真相。
- 不处理支付回调。

### 3.2 `openluogu-api`

技术：Rust、Axum、Tokio、Tower、Serde、SQLx、Utoipa。

职责：

- 认证、会话、角色和权限。
- 题库、比赛、社区、训练、课程、帮助中心。
- 提交创建和判题任务入队。
- 订单、权益和支付事件。
- OpenAPI、API 令牌、限流和 Webhook。
- 管理后台业务接口。
- 审计日志。

API 内部采用模块化单体：

```text
HTTP boundary
  ├─ middleware: request id, auth, CSRF, rate limit, tracing
  ├─ handlers
  ├─ application use cases
  ├─ domain rules
  └─ infrastructure adapters
```

### 3.3 `openluogu-judge`

技术：Rust、Tokio、Linux namespaces、cgroup v2、seccomp、Landlock/nsjail。

职责：

- 领取判题任务。
- 编译用户代码。
- 准备只读测试数据。
- 在隔离环境运行每个测试点。
- 比较输出或调用 checker。
- 汇总子任务和最终状态。
- 回传结果并释放资源。

判题进程不在公网监听端口，只连接数据库和必要的本地控制通道。

### 3.4 PostgreSQL

职责：

- 用户、题目、比赛、内容、课程、订单和审计。
- 提交任务和状态机。
- `FOR UPDATE SKIP LOCKED` 任务队列。
- 全文检索和模糊搜索。
- 通知与邮箱任务。
- 游标分页和聚合查询。

首版不要求 Redis。热点数据使用进程内短期缓存，跨进程一致性由 PostgreSQL 保证。

### 3.5 本地文件存储

目录建议：

```text
/var/lib/openluogu/
├─ uploads/
├─ sources/
├─ testdata/
├─ checkers/
├─ compile-cache/
└─ tmp/
```

约束：

- 测试数据和检查器只读。
- 用户源码按内容哈希存储。
- 编译缓存有容量上限和淘汰策略。
- 临时目录按判题 attempt 隔离。

## 4. 前端框架

### 4.1 应用层

```text
apps/web/
├─ app/
│  ├─ (public)/
│  ├─ (auth)/
│  ├─ (user)/
│  └─ api/                    # 只做 BFF 和 SSE 代理
├─ features/
│  ├─ auth/
│  ├─ problems/
│  ├─ submissions/
│  ├─ contests/
│  ├─ community/
│  ├─ trainings/
│  ├─ courses/
│  └─ help/
├─ styles/
│  ├─ tokens.css
│  ├─ base.css
│  └─ legacy-compat.css
├─ public/
└─ tests/
```

管理后台：

```text
apps/admin/
├─ app/
│  ├─ dashboard/
│  ├─ users/
│  ├─ problems/
│  ├─ contests/
│  ├─ moderation/
│  ├─ courses/
│  ├─ helpdesk/
│  └─ system/
├─ features/
└─ tests/
```

`apps/admin` 可以单独构建，也可以作为一个受保护路由组并入 `apps/web`。无论部署形态如何，组件必须来自 `packages/ui`。

### 4.2 共享组件

```text
packages/ui/
├─ layout/
│  ├─ AppShell
│  ├─ TopNav
│  ├─ SideNav
│  ├─ PageHeader
│  └─ Footer
├─ navigation/
│  ├─ Breadcrumb
│  ├─ Tabs
│  ├─ Dropdown
│  └─ Pagination
├─ data-display/
│  ├─ DataTable
│  ├─ UserBadge
│  ├─ StatBlock
│  ├─ DifficultyTag
│  ├─ SubmissionStatus
│  └─ EmptyState
├─ forms/
│  ├─ TextField
│  ├─ Select
│  ├─ Checkbox
│  ├─ Switch
│  ├─ MarkdownEditor
│  └─ CodeEditorShell
└─ feedback/
   ├─ Toast
   ├─ Dialog
   ├─ Drawer
   ├─ Skeleton
   └─ ErrorPanel
```

### 4.3 样式抽取流程

1. 枚举镜像页面，记录可见组件和计算样式。
2. 建立原创的颜色、字体栈、字号、间距、圆角、阴影和层级令牌。
3. 按顶部导航、侧栏、卡片、表格、按钮等组件归类布局规则。
4. 生成组件级基准截图。
5. 在 `packages/ui` 中重新实现样式，保留必要的结构类名。
6. 页面接 API 后逐页执行像素差异测试。
7. 删除不再引用的旧样式和静态假数据。

参考镜像的 HTML、CSS、JavaScript、品牌图片、图标、字体、用户内容和接口快照不进入生产包。尺寸和布局事实可以采用，具体发布素材必须来自本项目或具备兼容许可证。

### 4.4 样式优先级

```text
设计令牌
  > 共享组件样式
  > 领域组件样式
  > 页面布局样式
  > 局部状态样式
```

禁止页面直接复制一段近似组件样式来绕过共享组件。

### 4.5 服务端数据流

```text
Request
  ├─ Next.js Server Component
  │    ├─ 读取 Cookie
  │    ├─ 请求 Rust API
  │    ├─ 处理未登录/无权限/NotFound
  │    └─ 输出带稳定布局的 HTML
  └─ Client Island
       ├─ TanStack Query 增量更新
       ├─ 表单交互
       └─ SSE/订阅状态
```

公开页面优先服务端渲染；高频变更区域采用客户端 Island，避免整页刷新。

### 4.6 视觉回归

```text
fixtures/seed -> 启动测试实例 -> Playwright 固定视口截图
  -> 与 visual-baselines 对比
  -> 生成差异图、像素比例和组件偏移报告
  -> 未通过则阻断合并
```

基线版本与浏览器版本、字体包、种子数据和功能开关一起记录。

## 5. Rust 后端模块

### 5.1 Crate 关系

```text
openluogu-api
  ├─ openluogu-application
  │    ├─ openluogu-domain
  │    └─ openluogu-infrastructure
  ├─ openluogu-infrastructure
  └─ openluogu-judge-protocol

openluogu-judge
  ├─ openluogu-judge-scheduler
  ├─ openluogu-judge-runner
  ├─ openluogu-infrastructure
  └─ openluogu-judge-protocol
```

依赖方向：

- `domain` 不依赖数据库、HTTP 和文件系统实现。
- `application` 依赖 `domain` 接口。
- `infrastructure` 实现数据库和外部服务适配。
- HTTP handler 依赖 application 用例。

### 5.2 领域模块

| 模块 | 聚合与职责 |
|---|---|
| identity | User、Session、Role、Token、MFA |
| problems | Problem、ProblemVersion、Tag、TestDataRef |
| submissions | Submission、Source、SubmissionStatus |
| judging | JudgeTask、Attempt、CaseResult、Checker |
| contests | Contest、Registration、Clarification、Standing |
| community | Discussion、Post、Article、Reaction、Report |
| trainings | Training、TrainingItem、Progress |
| courses | Course、Section、Lesson、Enrollment |
| commerce | Order、PaymentEvent、Entitlement、Refund |
| helpdesk | HelpArticle、Faq、Ticket、TicketMessage |
| notifications | Notification、Preference、Delivery |
| moderation | ModerationAction、Penalty、Appeal |
| audit | AuditEvent |

### 5.3 API 分层

```text
Router
  -> Middleware
  -> Handler
  -> Application Service
  -> Domain Service / Aggregate
  -> Repository Trait
  -> SQLx Repository
  -> PostgreSQL
```

Handler 不拼 SQL，不在响应层隐藏关键权限判断，不直接暴露数据库实体。

## 6. 关键请求流程

### 6.1 页面浏览

```text
Browser -> Next.js SSR -> Rust API -> PostgreSQL
                         -> 页面 HTML/Cache
Browser -> hydration -> 增量请求
```

### 6.2 登录

```text
登录表单 -> API 验证 Argon2id
        -> 创建服务端会话
        -> Set-Cookie: HttpOnly/Secure/SameSite
        -> 返回用户 DTO
        -> Web 写入页面状态
```

### 6.3 提交代码

```text
Editor
  -> POST /submissions + Idempotency-Key
  -> API 鉴权、比赛状态、语言、题目限制
  -> 保存源码哈希和提交记录
  -> 同一事务创建 judge_task
  -> 返回 submissionId
  -> Web 建立 SSE/轮询结果
```

### 6.4 判题

```text
judge worker
  -> SELECT ... FOR UPDATE SKIP LOCKED
  -> 获取任务租约
  -> 解析语言适配器
  -> 编译或命中编译缓存
  -> 加载测试组
  -> 每个测试点创建隔离进程
  -> 收集状态/时间/内存/输出摘要
  -> 汇总子任务
  -> 幂等写回 attempt 和 result
  -> 更新 submission 完成状态
  -> SSE 推送
```

### 6.5 审核

```text
举报 -> 审核队列 -> 审核员查看上下文
     -> 执行隐藏/恢复/警告/禁言
     -> 事务写入动作、状态和通知
     -> 写审计日志
```

### 6.6 课程权益

```text
订单创建 -> 支付适配器 -> 签名回调
        -> 幂等事件处理
        -> 订单状态
        -> 授予 entitlement
        -> 学习权限查询
```

默认关闭在线支付；管理员可在后台人工授予课程权益。

## 7. 判题框架

### 7.1 状态机

提交状态：

```text
QUEUED -> COMPILING -> RUNNING -> JUDGING -> FINISHED
   │          │           │          │
   └──────────┴───────────┴──────────┴──> SYSTEM_ERROR
   └────────────────────────────────────> CANCELLED
```

任务状态：

```text
PENDING -> LEASED -> RUNNING -> COMPLETED
   ▲          │         │
   └─ EXPIRED ┴─────────┴──> FAILED/RETRY
```

### 7.2 调度策略

优先级：

1. 比赛进行中的提交。
2. 普通用户提交。
3. 自定义测试。
4. 管理员批量重测。

公平性：

- 同一用户连续提交不会长期占用全部 worker。
- 单题异常流量可被隔离到低并发池。
- 重测任务在高峰期自动降级。
- worker 按语言能力领取任务，避免领取后无法执行。

### 7.3 语言适配器

示例结构：

```text
languages/cpp20/
├─ adapter.toml
├─ compile.sh
├─ run.sh
└─ version.sh
```

`adapter.toml` 应描述：

```toml
id = "cpp20"
display_name = "C++20"
source_file = "main.cpp"
binary_file = "main"
compile_timeout_ms = 10000
run_timeout_multiplier = 1.0
memory_multiplier = 1.0
compile_command = ["g++", "-O2", "-std=c++20", "-pipe", "-o", "main", "main.cpp"]
run_command = ["./main"]
```

实际实现中命令必须由代码白名单组合，不能直接执行配置中的任意 shell 字符串。

### 7.4 沙箱

每个测试点的隔离范围：

- Mount namespace：根文件系统只读，工作目录独立。
- PID namespace：不可见宿主进程。
- IPC namespace：隔离共享内存和信号量。
- UTS namespace：隔离主机名。
- User namespace：映射到非特权 UID/GID。
- Network namespace：无网络设备。
- cgroup v2：CPU、内存、PIDs、IO 限制。
- seccomp：只允许编译器或解释器需要的系统调用。
- Landlock/nsjail：限制可读和可写路径。
- `RLIMIT_*`：文件、栈、进程和 CPU 兜底限制。

### 7.5 性能优化

| 热点 | 策略 |
|---|---|
| 任务领取 | 批量领取 + `SKIP LOCKED` |
| 编译器启动 | 编译缓存和热点语言预检 |
| Python/PyPy 启动 | worker 预热，解释器路径固定 |
| 测试数据 | 内容哈希缓存与只读映射 |
| 输出比较 | 流式比较，限制最大输出 |
| 数据库写回 | 批量更新测试点结果 |
| 状态刷新 | SSE 推送，断线回退查询 |
| 指标 | 原子计数与周期性聚合 |

### 7.6 判题正确性

- 记录语言版本、编译器版本、测试数据哈希和 checker 版本。
- 区分编译错误、运行错误、内存超限、超时和系统错误。
- 子任务按配置计算部分分。
- 重测生成新 attempt，不覆盖旧结果。
- 所有结果回写使用 attempt ID 幂等。

## 8. API 框架

### 8.1 路由分组

```text
/api/v1
├─ /auth
├─ /me
├─ /users
├─ /problems
├─ /submissions
├─ /contests
├─ /discussions
├─ /articles
├─ /trainings
├─ /courses
├─ /orders
├─ /help
├─ /tickets
├─ /notifications
├─ /admin
└─ /openapi.json
```

### 8.2 中间件

顺序建议：

1. request ID。
2. tracing。
3. 安全头。
4. body 大小限制。
5. 身份识别。
6. CSRF。
7. 限流。
8. 权限。
9. handler。
10. 错误映射。

### 8.3 错误模型

错误包含：

- 稳定机器码。
- 用户可读消息。
- 可选字段错误。
- request ID。
- 是否可重试。

前端依据机器码决定展示和恢复策略。

## 9. 数据与事务

### 9.1 一致性边界

| 操作 | 一致性要求 |
|---|---|
| 创建提交 | 提交记录和判题任务同事务创建 |
| 关闭比赛 | 比赛状态、榜单快照和缓存同事务或可重算 |
| 支付回调 | 事件幂等、订单、权益和审计一致 |
| 审核操作 | 内容状态、通知和审计一致 |
| 重测 | 新 attempt、任务和旧结果保留一致 |

### 9.2 缓存

- 进程内缓存仅用于可重建数据。
- 缓存键包含资源版本或更新时间。
- 用户权限不长期缓存在本地。
- 比赛封榜状态必须读取权威状态。

### 9.3 搜索

首版使用：

- PostgreSQL `tsvector`。
- `pg_trgm` 用于中文模糊匹配和拼写近似。
- 搜索文档表存储可搜索字段和可见性。
- 内容发布、隐藏和删除时更新索引。

## 10. 原生部署框架

### 10.1 单机拓扑

```text
systemd
├─ openluogu-api.service
├─ openluogu-web.service
├─ openluogu-judge.service
├─ caddy.service
└─ postgresql.service
```

### 10.2 目录

```text
/opt/openluogu/
├─ bin/
├─ web/
├─ migrations/
└─ public/

/etc/openluogu/
├─ openluogu.toml
├─ secrets.env
└─ languages/

/var/lib/openluogu/
├─ uploads/
├─ sources/
├─ testdata/
├─ checkers/
└─ compile-cache/

/var/log/openluogu/
```

### 10.3 安装脚本

`install.sh` 步骤：

1. 检查 root 和操作系统。
2. 检查 Node、PostgreSQL、语言工具链。
3. 创建 `openluogu` 系统用户。
4. 安装二进制和 Web 产物。
5. 初始化数据库和 migration。
6. 写入 systemd 单元。
7. 配置 Caddy/Nginx。
8. 创建管理员。
9. 启动服务。
10. 执行健康检查。

### 10.4 发布物

原生发布包：

```text
openluogu-x.y.z-linux-x86_64/
├─ install.sh
├─ upgrade.sh
├─ backup.sh
├─ bin/
├─ web/
├─ migrations/
├─ systemd/
├─ languages/
├─ LICENSE
├─ README.md
└─ SHA256SUMS
```

### 10.5 后期扩展

后期容器化时，以上进程边界可以直接映射为独立服务，但当前实现不得为容器预埋复杂抽象。判题节点、worker、API 和 Web 已经具有清晰边界，后续迁移不会改变领域代码。

## 11. 可观测性

### 11.1 日志

结构化字段：

- timestamp
- level
- service
- request_id
- user_id
- route
- status
- latency_ms
- error_code
- judge_task_id
- submission_id

敏感字段统一脱敏。

### 11.2 指标

API：

- 请求数量、延迟、状态码。
- 数据库连接池。
- 限流命中。
- SSE 连接数。

判题：

- 队列长度和等待时间。
- 各语言吞吐和失败率。
- 编译时间、运行时间和内存。
- 缓存命中率。
- 沙箱异常和系统错误。

业务：

- 每日提交和活跃用户。
- 比赛参赛和提交量。
- 举报与工单积压。
- 课程学习完成率。

### 11.3 健康检查

- `/health/live`：进程存活。
- `/health/ready`：数据库、migration 版本和必要依赖。
- judge worker 单独上报数据库、语言和沙箱状态。

## 12. 测试框架

### 12.1 Rust

- 领域单元测试。
- SQLx 集成测试。
- API 权限测试。
- 判题状态机测试。
- 沙箱资源限制和系统调用测试。
- 判题性能基准。

### 12.2 Node

- 组件单元测试。
- 表单和编辑器交互测试。
- API client 类型测试。
- Playwright E2E。
- 视觉差异测试。

### 12.3 E2E

```text
注册 -> 登录 -> 题库 -> 题目 -> 提交 -> 结果
创建比赛 -> 报名 -> 提交 -> 榜单
发帖 -> 回复 -> 举报 -> 审核
创建课程 -> 授予权益 -> 学习 -> 进度
创建工单 -> 管理员回复 -> 关闭
创建 API 令牌 -> 调用接口 -> 限流
```

## 13. 部署与升级流程

### 13.1 安装

```bash
tar -xzf openluogu-x.y.z-linux-x86_64.tar.gz
cd openluogu-x.y.z-linux-x86_64
sudo ./install.sh --domain oj.example.com
```

### 13.2 升级

```bash
sudo ./upgrade.sh /path/to/openluogu-next.tar.gz
```

升级流程：

1. 校验发行包。
2. 备份数据库和配置。
3. 停止写服务。
4. 替换二进制和 Web。
5. 执行 migration。
6. 启动服务。
7. 执行自检。
8. 失败时恢复上一版本。

### 13.3 备份

```bash
sudo /opt/openluogu/bin/openluogu-cli backup --output /backup/openluogu
```

备份内容：

- PostgreSQL dump。
- 上传文件和测试数据。
- 配置和密钥。
- 版本与 migration 信息。
- SHA256 校验和。

## 14. 安全边界

### 14.1 信任边界

| 边界 | 不可信内容 |
|---|---|
| Browser -> Web | 所有请求参数、Cookie、上传和 Markdown |
| Web -> API | 用户会话和代理请求 |
| API -> DB | 参数化查询和事务 |
| API -> Judge | 用户源码、语言、题目限制 |
| Judge -> Host | 用户代码执行进程 |
| Payment -> API | 回调正文和签名 |
| Webhook -> 外部 | 目标 URL 和响应 |

### 14.2 关键控制

- 认证与会话。
- 资源级权限。
- CSRF。
- 限流。
- 输入验证。
- 富文本清洗。
- 文件上传重编码。
- SSRF 防护。
- 判题沙箱。
- 审计日志。
- 依赖与供应链检查。

## 15. 架构决策摘要

| ADR | 决策 |
|---|---|
| ADR-001 | 使用 Node.js + Next.js 作为前端运行时和 SSR 框架 |
| ADR-002 | 使用 Rust 模块化单体作为唯一业务 API |
| ADR-003 | 使用 PostgreSQL 作为数据和队列基础设施 |
| ADR-004 | 前端以镜像为视觉基线，组件统一进入 `packages/ui` |
| ADR-005 | 管理后台复用前台组件，不采用另一套主题 |
| ADR-006 | 判题使用 Rust worker 和 Linux 原生隔离 |
| ADR-007 | 首版部署采用原生发行包和 systemd |
| ADR-008 | 容器化后期独立实施 |
| ADR-009 | P0 支持 C、C++、Rust、Go、Java、Python、PyPy 和 Node.js |
| ADR-010 | 使用 SSE 推送提交状态，轮询作为断线回退 |

任何改变这些边界的方案需要新增 ADR，并同步更新本文件和 PRD。
