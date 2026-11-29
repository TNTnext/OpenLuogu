# OpenLuogu

<p align="center">
  <strong>可自托管、可二次开发的开源算法学习与在线评测平台</strong>
</p>

<p align="center">
  <a href="https://github.com/TNTnext/OpenLuogu/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/TNTnext/OpenLuogu/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-2ea44f.svg"></a>
  <img alt="Rust stable" src="https://img.shields.io/badge/Rust-stable-b7410e?logo=rust">
  <img alt="Node.js 22" src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-17-4169e1?logo=postgresql">
</p>

<p align="center">
  <a href="docs/assets/openluogu-preview.png">
    <img src="docs/assets/openluogu-preview.png" alt="OpenLuogu 首页预览" width="100%">
  </a>
</p>

<p align="center">
  题库 · 在线评测 · 社区 · 比赛 · 训练 · 网校 · 帮助中心 · 开放 API · 管理后台
</p>

OpenLuogu 将算法学习所需的题库、判题、讨论、比赛、训练、课程和帮助中心放在同一套自托管系统中。前端使用 Node.js 22 与 Next.js，业务 API 和判题调度器使用 Rust，数据存储使用 PostgreSQL。页面壳、卡片密度、表格、导航和响应式布局基于提供的镜像快照做视觉重建，品牌、文案、代码与演示数据均替换为 OpenLuogu 自有内容。当前阶段采用原生进程部署，不依赖容器。

> OpenLuogu 是独立开源项目，与任何现有在线评测平台不存在隶属或官方关联。

## 当前状态

这是一个可运行、可扩展的 `v0.1.0` 基础版本。真实 API、数据库、身份会话、多语言判题、内容浏览和管理员只读概览已经贯通；比赛榜单、完整课程学习流程、社区写操作和开放平台写能力仍在路线图中。

| 模块 | 当前能力 | 状态 |
|---|---|---|
| 身份认证 | 注册、登录、退出、HttpOnly 会话、CSRF、角色字段 | 可用 |
| 题库 | 列表、筛选、题面、样例、Markdown/LaTeX、难度与标签 | 可用 |
| 判题 | 提交、任务租约、bubblewrap 沙箱、测试点、结果查询 | 可用 |
| 多语言 | C、C++、Rust、Go、Java、Python、PyPy、Node.js | 可用 |
| 评测记录 | 用户提交列表、提交详情、每个测试点结果 | 可用 |
| 内容中心 | 有题、比赛、讨论、文章、训练、网校、帮助文档列表、详情和浏览状态 | 基础版 |
| 工单 | 登录用户创建反馈工单 | 基础版 |
| 管理 API | 统计数据与用户列表 | 基础版 |
| 管理后台 | 管理员概览、指标卡、用户表格、服务端权限校验 | 只读版 |
| 社区互动 | 回复、收藏、关注、举报与审核 | 路线图 |
| 开放平台 | 永久 API Token、Webhook、限流与 SDK | 路线图 |
| 视觉重建 | 9 个主页面（含独立“有题”入口）、7 个详情页、后台与移动布局 | 已验收主要尺寸 |

产品范围与验收标准见 [PRD](docs/PRD.md)，系统设计见 [框架说明](docs/FRAMEWORK.md)，完整操作步骤见 [使用与部署文档](docs/USER_GUIDE.md)。

## 功能概览

- **在线评测**：独立判题 worker、PostgreSQL 队列、任务租约、AC/WA/TLE/RE/CE/MLE/OLE 状态区分。
- **多语言执行**：固定编译参数、资源限制、禁网、临时工作区和编译阶段沙箱隔离。
- **算法内容**：OJ 题库、独立“有题”练习入口、样例、测试点、标签、难度与题面渲染。
- **学习社区**：讨论、文章、训练题单、比赛、课程和统一帮助中心。
- **安全会话**：Argon2id 密码哈希、HttpOnly Cookie、CSRF 校验、参数化 SQL。
- **原生部署**：Node.js、Rust API、判题 worker 和 PostgreSQL 可在单台 Linux 主机运行。
- **可维护工程**：pnpm workspace、Cargo workspace、SQL migration、OpenAPI 入口、CI 与视觉预览。

<details>
  <summary>移动端预览</summary>
  <p align="center">
    <img src="docs/assets/openluogu-preview-mobile.png" alt="OpenLuogu 移动端预览" width="390">
  </p>
</details>

<p align="center">
  <img src="docs/assets/openluogu-preview-problem.png" alt="题目详情与在线评测界面" width="49%">
  <img src="docs/assets/openluogu-preview-admin.png" alt="管理后台概览" width="49%">
</p>

## 架构

```mermaid
flowchart LR
  U[浏览器] --> W[Next.js 22<br/>SSR + UI]
  W -->|/api/v1| A[Rust Axum API]
  A --> P[(PostgreSQL 17)]
  J[Rust Judge Worker] -->|SKIP LOCKED 租约| P
  J --> S[Linux 隔离执行器]
  S --> L[C / C++ / Rust / Go / Java / Python / PyPy / Node]
```

核心原则：

- Web 不直接持有数据库凭据，所有业务读写经过 Rust API。
- PostgreSQL 同时承担主数据、会话与默认判题队列。
- 判题 worker 不开放公网端口，只消费任务并回写幂等结果。
- 容器化属于后续阶段；当前部署只要求 Linux、PostgreSQL 和对应语言工具链。

## 快速开始

### 环境要求

- Ubuntu 24.04 LTS x86_64 或兼容 Linux。
- Node.js 22 LTS、pnpm 10。
- Rust stable、Cargo、rustfmt、Clippy。
- PostgreSQL 16 或 17。
- 判题环境：`bubblewrap`、GCC/G++、Rust、Go、OpenJDK、Python、PyPy 和 Node.js。

中国大陆网络环境可使用 TUNA 配置脚本：

```bash
sudo ./scripts/configure-ubuntu-tuna.sh
sudo ./scripts/install-node-tuna.sh
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
```

### 1. 准备数据库

```bash
sudo -u postgres psql
```

```sql
CREATE ROLE openluogu LOGIN PASSWORD 'openluogu_dev';
CREATE DATABASE openluogu OWNER openluogu;
\q
```

### 2. 安装依赖

```bash
git clone https://github.com/TNTnext/OpenLuogu.git
cd OpenLuogu
cp .env.example .env
pnpm install
```

### 3. 启动三个进程

终端一，启动 API：

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-api
```

终端二，启动判题 worker：

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-judge
```

终端三，启动 Web：

```bash
pnpm dev
```

打开：

- Web：<http://127.0.0.1:3000>
- API 健康检查：<http://127.0.0.1:8080/health/ready>
- OpenAPI 入口：<http://127.0.0.1:8080/api/v1/openapi.json>

API 首次启动时自动执行 migration，并创建示例题目、比赛、文章、课程、帮助文档和本地管理员。

默认管理员来自 `.env.example`：

```text
admin / OpenLuogu2026!
```

部署到共享环境前必须修改 `ADMIN_PASSWORD`，并清理示例数据或替换为自有内容。

## 常用命令

| 命令 | 用途 |
|---|---|
| `pnpm dev` | 启动 Next.js 开发服务器 |
| `pnpm build` | 构建 Next.js standalone 产物 |
| `pnpm --filter @openluogu/web start` | 启动已构建的 Web |
| `cargo run -p openluogu-api` | 启动 Rust API |
| `cargo run -p openluogu-judge` | 启动判题 worker |
| `./scripts/smoke-api.sh` | 验证健康检查、登录和一次真实提交 |
| `./scripts/smoke-judge.sh` | 验证 AC、WA、TLE、RE、CE 状态矩阵 |

## 支持语言

| ID | 语言 | 编译/运行 |
|---|---|---|
| `c11` | C11 | GCC |
| `cpp17` | C++17 | G++ |
| `cpp20` | C++20 | G++ |
| `rust` | Rust | rustc |
| `go` | Go | go |
| `java17` | Java 17 | javac / java |
| `java21` | Java 21 | javac / java |
| `python312` | Python 3.12 | python3 |
| `pypy3` | PyPy3 | pypy3 |
| `node20` | Node.js 20 | node |
| `node22` | Node.js 22 | node |

生产环境必须固定每个工具链版本，并在发布前运行 `scripts/smoke-judge.sh`。当前 Linux 隔离链路适合单机开发和预发布；公网多租户生产环境还应补充 cgroup v2、seccomp、Landlock、独立判题主机和审计策略。

## API 示例

```bash
curl http://127.0.0.1:8080/health/live
curl http://127.0.0.1:8080/api/v1/problems
curl http://127.0.0.1:8080/api/v1/meta
```

创建提交需要先登录并取得 CSRF Token：

```bash
curl -c cookies.txt \
  -H 'content-type: application/json' \
  -d '{"account":"admin","password":"OpenLuogu2026!"}' \
  http://127.0.0.1:8080/api/v1/auth/login
```

随后使用响应中的 `csrfToken`：

```bash
curl -b cookies.txt \
  -H 'content-type: application/json' \
  -H 'x-csrf-token: YOUR_CSRF_TOKEN' \
  -d '{"language":"cpp17","sourceCode":"#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}"}' \
  http://127.0.0.1:8080/api/v1/problems/A1000/submissions
```

## 工程结构

```text
.
├─ apps/web/                Next.js Web 应用
├─ packages/ui/             共享 UI 组件与设计令牌
├─ crates/api/              Rust Axum HTTP API
├─ crates/domain/           领域类型与多语言定义
├─ crates/judge/            判题 worker 与隔离执行器
├─ migrations/              只追加的 PostgreSQL migration
├─ docs/                    产品、框架、使用与运维文档
├─ scripts/                 TUNA、烟测与本地环境脚本
├─ fixtures/                本地种子与不提交的参考镜像
└─ .github/                 CI 与开源协作模板
```

## 质量门禁

```bash
./scripts/use-tuna-env.sh cargo fmt --all --check
./scripts/use-tuna-env.sh cargo clippy --workspace --all-targets -- -D warnings
./scripts/use-tuna-env.sh cargo test --workspace
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

涉及判题的修改还必须运行：

```bash
./scripts/smoke-api.sh
./scripts/smoke-judge.sh
```

## 文档

- [产品需求文档](docs/PRD.md)
- [系统框架说明](docs/FRAMEWORK.md)
- [使用与部署指南](docs/USER_GUIDE.md)
- [开发环境配置](docs/operations/development.md)
- [贡献指南](CONTRIBUTING.md)
- [安全策略](SECURITY.md)
- [工程协作规范](AGENTS.md)

## 路线图

- [x] monorepo、数据库 migration、身份会话和审计基础。
- [x] 题库、题面、提交、PostgreSQL 队列和 bubblewrap 判题。
- [x] AC、WA、TLE、RE、CE 状态矩阵与 11 种语言适配。
- [x] 首页、题库、题目、提交记录、社区与服务入口页面。
- [ ] 完整管理后台、内容编辑、审核、封禁和重测。
- [ ] 比赛报名、榜单、封榜、答疑和虚拟参赛。
- [ ] 社区回复、收藏、关注、举报和通知中心。
- [ ] 训练进度、课程章节与学习权益。
- [ ] API Token、作用域、限流、Webhook 和 SDK。
- [ ] cgroup v2、seccomp、Landlock、判题机集群与编译缓存。

## 贡献与安全

提交代码前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。发现安全问题时请遵循 [SECURITY.md](SECURITY.md)，不要在公开 Issue 中粘贴令牌、Cookie、用户代码或测试数据。

## 许可证

本项目使用 [MIT License](LICENSE)。

第三方依赖、字体、图标与参考素材按各自许可证使用。仓库不包含参考快照中的原站商标、用户内容、账号、Cookie 或浏览器 profile。
