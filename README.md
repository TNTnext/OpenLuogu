# OpenLuogu

<p align="center">
  <strong>可直接使用镜像桌面前端、可自托管、可二次开发的开源算法学习与在线评测平台</strong>
</p>

<p align="center">
  <a href="https://github.com/TNTnext/OpenLuogu/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/TNTnext/OpenLuogu/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-2ea44f.svg"></a>
  <img alt="Rust stable" src="https://img.shields.io/badge/Rust-stable-b7410e?logo=rust">
  <img alt="Node.js 22" src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-16%2B-4169e1?logo=postgresql">
  <img alt="Desktop only" src="https://img.shields.io/badge/UI-desktop--only-4c6ef5">
</p>

<p align="center">
  <a href="docs/assets/openluogu-preview.png">
    <img src="docs/assets/openluogu-preview.png" alt="OpenLuogu 首页" width="100%">
  </a>
</p>

<p align="center">
  题库 · 在线评测 · 社区 · 比赛 · 训练 · 网校 · 帮助中心 · 开放 API · 管理后台
</p>

OpenLuogu 直接使用用户提供的洛谷桌面镜像作为前端基线。仓库中的
`apps/web/mirror/site/pages/` 保存 21 个清理后的完整页面，保留原页面结构、
CSS、字体、图片、表格密度和导航层级；Node.js 只做字段注入、会话适配和 API
代理，不重画一套页面。后端使用 Rust，判题支持 C、C++、Rust、Go、Java、
Python、PyPy 和 Node.js。当前版本面向 Ubuntu 原生进程部署，容器化属于后续阶段。

> OpenLuogu 是独立开源项目，与任何现有在线评测平台不存在隶属、授权或官方合作关系。
> MIT 覆盖项目自有代码与原创内容；导入的前端资源保留
> [`provenance.json`](apps/web/mirror/provenance.json) 中记录的来源。

## 界面预览

<p align="center">
  <img src="docs/assets/openluogu-preview-problem.png" alt="题目详情与在线评测" width="49%">
  <img src="docs/assets/openluogu-preview-admin.png" alt="管理后台概览" width="49%">
</p>

界面仅面向桌面端，验收视口为 `1440×900`，最小内容宽度 `1240px`。

## 当前状态

这是一个已经跑通真实数据库、API、会话和判题的 `v0.1.0` 基础版。
页面浏览广泛可用，管理与业务编辑能力按里程碑逐步补齐。

| 模块 | 当前能力 | 状态 |
|---|---|---|
| 镜像前端 | 21 个完整桌面页面、108 个本地资源、DOM 字段注入、桌面 E2E | 可用 |
| 身份 | 注册、登录、退出、Argon2id、HttpOnly 会话、CSRF | 可用 |
| 题库 | 列表、筛选、题面、样例、标签、难度、Markdown/LaTeX | 可用 |
| 评测 | 提交、队列、租约恢复、逐测试点结果、幂等 | 可用 |
| 多语言 | 11 个 C/C++/Rust/Go/Java/Python/PyPy/Node 语言 ID | 可用 |
| 记录 | 用户提交列表与详情 | 可用 |
| 内容中心 | 比赛、讨论、文章、训练、网校、帮助中心浏览 | 基础版 |
| 工单 | 登录用户创建工单、CSRF 与幂等 | 基础版 |
| 管理员 | 统计和用户列表、服务端角色校验 | 只读版 |
| 社区互动 | 回复、收藏、关注、举报、审核 | 路线图 |
| 开放平台 | Token、作用域、限流、Webhook、SDK | 路线图 |
| 部署 | Ubuntu 原生进程、TUNA 镜像脚本、CI | 可用 |

完整范围见 [PRD](docs/PRD.md)，工程结构见 [框架说明](docs/FRAMEWORK.md)。

## 功能亮点

- **沿用给定前端**：不重写 React/Vue/Next.js，页面主体直接来自用户提供的镜像页面。
- **桌面像素级基线**：保留镜像布局、字体、密度、组件视觉和管理后台 `.admin-card`。
- **真实后端**：Rust API、PostgreSQL migration、HttpOnly 会话和结构化错误。
- **多语言评测**：编译一次、逐测试点运行，任务租约可在 worker 崩溃后恢复。
- **资源与安全限制**：bubblewrap、禁网、只读系统、临时目录、输出上限和幂等回写。
- **部署简单**：单机运行 Web、API、Judge、PostgreSQL，提供清华 TUNA 脚本。
- **可开源维护**：MIT、CI、烟测、桌面截图、素材来源和明确的未完成能力。

## 架构

```mermaid
flowchart LR
  U[桌面浏览器] --> W[Node.js 22<br/>镜像页面 + DOM 字段注入]
  W -->|/api/v1| A[Rust Axum API]
  A --> P[(PostgreSQL 16+)]
  J[Rust Judge Worker] -->|任务租约| P
  J --> S[bubblewrap 沙箱]
  S --> L[C / C++ / Rust / Go / Java / Python / PyPy / Node]
```

- Web 不持有数据库凭据。
- Rust API 是唯一业务写入口。
- Judge worker 不开放公网端口。
- 前端资源与增强脚本都从本站加载。
- 当前不以 Docker 或容器编排作为运行前提。

## 快速开始

### Ubuntu 依赖

目标环境为 Ubuntu 24.04 LTS x86_64。需要：

- PostgreSQL 16 或 17。
- Node.js 22、pnpm 10。
- Rust stable、rustfmt、Clippy。
- `bubblewrap` 与多语言工具链。

中国大陆网络可先切换到 TUNA：

```bash
sudo ./scripts/configure-ubuntu-tuna.sh
sudo apt-get update
sudo ./scripts/install-node-tuna.sh
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
```

### 数据库

```bash
sudo -u postgres psql
```

```sql
CREATE ROLE openluogu LOGIN PASSWORD 'openluogu_dev';
CREATE DATABASE openluogu OWNER openluogu;
\q
```

生产环境请使用独立强密码，并限制 PostgreSQL 只监听本机或私网。

### 安装与启动

```bash
git clone https://github.com/TNTnext/OpenLuogu.git
cd OpenLuogu
cp .env.example .env
pnpm install
```

分别启动三个进程：

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-api
./scripts/use-tuna-env.sh cargo run -p openluogu-judge
pnpm dev
```

打开：

- Web：<http://127.0.0.1:3000>
- API：<http://127.0.0.1:8080/health/ready>
- OpenAPI 入口：<http://127.0.0.1:8080/api/v1/openapi.json>

API 首次启动会执行 migration、创建原创示例内容和本地管理员。
`.env.example` 中的默认管理员只用于开发，部署前必须修改 `ADMIN_PASSWORD`。

## 常用命令

| 命令 | 用途 |
|---|---|
| `pnpm dev` | 启动 Node.js 镜像前端 |
| `pnpm build` | 检查镜像页面、资源和入口 |
| `pnpm lint` | 检查远程脚本、遗留链接和 JS 语法 |
| `pnpm typecheck` | 检查 ES Module 语法与镜像资源 |
| `pnpm test` | Node 单元测试 |
| `pnpm test:e2e` | Playwright 桌面 E2E |
| `pnpm previews` | 生成三张 1440×900 预览图 |
| `cargo run -p openluogu-api` | 启动 Rust API |
| `cargo run -p openluogu-judge` | 启动判题 worker |
| `./scripts/smoke-api.sh` | 登录、幂等提交和 AC 烟测 |
| `./scripts/smoke-judge.sh` | AC/WA/TLE/RE/CE 状态矩阵 |

## 支持语言

| ID | 语言 | 工具链 |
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

生产发布必须固定工具链版本，并运行 `scripts/smoke-judge.sh`。

## API 示例

```bash
curl http://127.0.0.1:8080/health/live
curl http://127.0.0.1:8080/api/v1/problems
curl http://127.0.0.1:8080/api/v1/meta
```

登录并创建提交：

```bash
curl -c cookies.txt \
  -H 'content-type: application/json' \
  -d '{"account":"admin","password":"OpenLuogu2026!"}' \
  http://127.0.0.1:8080/api/v1/auth/login
```

从响应读取 `csrfToken` 后：

```bash
curl -b cookies.txt \
  -H 'content-type: application/json' \
  -H 'x-csrf-token: CSRF_TOKEN' \
  -H 'idempotency-key: example-submit-0001' \
  -d '{"language":"cpp17","sourceCode":"#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}"}' \
  http://127.0.0.1:8080/api/v1/problems/A1000/submissions
```

## 工程结构

```text
.
├─ apps/web/
│  ├─ mirror/                 21 个完整镜像页面、本地资源与来源清单
│  ├─ public/                 OpenLuogu 增强样式与脚本
│  ├─ scripts/                导入、检查、构建、截图
│  ├─ src/                    Node SSR、路由、字段注入和 API 代理
│  └─ tests/                  单元测试与桌面 E2E
├─ crates/api/                Rust Axum API
├─ crates/domain/             领域类型与语言矩阵
├─ crates/judge/              判题 worker 与隔离执行器
├─ migrations/                只追加 PostgreSQL migration
├─ docs/                      PRD、框架、使用、运维与截图
├─ scripts/                   TUNA 与系统烟测
└─ .github/                   CI 和开源协作模板
```

## 质量门禁

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
./scripts/use-tuna-env.sh cargo fmt --all --check
./scripts/use-tuna-env.sh cargo clippy --workspace --all-targets -- -D warnings
./scripts/use-tuna-env.sh cargo test --workspace
git diff --check
```

涉及判题时再运行：

```bash
./scripts/smoke-api.sh
./scripts/smoke-judge.sh
```

## 文档

- [产品需求文档](docs/PRD.md)
- [系统框架说明](docs/FRAMEWORK.md)
- [使用与部署指南](docs/USER_GUIDE.md)
- [开发环境配置](docs/operations/development.md)
- [工程协作规范](AGENTS.md)
- [贡献指南](CONTRIBUTING.md)
- [安全策略](SECURITY.md)
- [导入素材与许可证说明](apps/web/mirror/provenance.json)

## 路线图

- [x] 桌面镜像直用、资源本地化、动态页面注入。
- [x] 身份、会话、CSRF、题库、提交和记录。
- [x] 多语言判题、租约恢复、幂等和状态矩阵。
- [x] 首页、题库、题目、内容中心、帮助与管理员概览。
- [x] Ubuntu/TUNA 原生部署脚本、CI 与桌面预览。
- [ ] 管理编辑、审核、封禁和重测。
- [ ] 比赛报名、榜单、封榜、答疑和虚拟参赛。
- [ ] 社区写操作、通知和审核队列。
- [ ] 训练进度、网校章节、课程权益与支付。
- [ ] API Token、限流、Webhook、SDK 和完整 OpenAPI。
- [ ] cgroup v2、seccomp、Landlock、判题集群与编译缓存。

## 许可证

项目自有代码与原创内容使用 [MIT License](LICENSE)。导入的参考页面、样式、字体和图片
不因本仓库采用 MIT 而被重新授权，来源与 SHA-256 记录在
[`apps/web/mirror/provenance.json`](apps/web/mirror/provenance.json)。
