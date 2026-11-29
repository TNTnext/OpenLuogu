# OpenLuogu 使用与部署指南

本文面向首次部署 OpenLuogu 的维护者、管理员和本地开发者，覆盖环境准备、数据库初始化、启动、验证、日常使用、升级和常见故障。

产品范围见 [PRD](PRD.md)，系统边界见 [框架说明](FRAMEWORK.md)。当前版本使用原生 Linux 进程，不依赖 Docker。

## 1. 运行架构

OpenLuogu 由三个长期运行的应用进程和一个数据库组成：

| 进程 | 默认地址 | 职责 |
|---|---|---|
| Web | `http://127.0.0.1:3000` | Next.js 页面、SSR、API 反向代理 |
| API | `http://127.0.0.1:8080` | 身份、题目、提交、内容和管理接口 |
| Judge Worker | 无监听端口 | 领取判题任务、运行沙箱、回写结果 |
| PostgreSQL | `127.0.0.1:5432` | 业务数据、会话、判题任务和结果 |

Web 不直接连接 PostgreSQL。所有业务读写都通过 `/api/v1` 进入 Rust API。

## 2. 环境准备

### 2.1 推荐系统

- Ubuntu 24.04 LTS x86_64。
- 4 核 CPU、8 GB 内存起步。
- 能运行 Linux namespace/bubblewrap 的宿主或 WSL2。
- PostgreSQL 16 或 17。

JavaScript 和 Rust 逻辑可以在 Windows 或 macOS 开发，但判题安全与资源限制只在 Linux 验收。

### 2.2 Ubuntu 软件

先将 APT 切换到清华大学 TUNA 镜像：

```bash
cd OpenLuogu
sudo ./scripts/configure-ubuntu-tuna.sh
sudo apt-get update
```

安装基础依赖和判题工具链：

```bash
sudo apt-get install -y \
  build-essential \
  ca-certificates \
  curl \
  git \
  jq \
  pkg-config \
  libssl-dev \
  postgresql \
  postgresql-contrib \
  bubblewrap \
  gcc \
  g++ \
  golang-go \
  openjdk-21-jdk-headless \
  python3 \
  pypy3
```

### 2.3 Node.js 22

使用仓库脚本从 TUNA 下载 Node.js 预编译包并校验 SHA-256：

```bash
sudo ./scripts/install-node-tuna.sh
sudo ln -sfn /opt/node22/bin/node /usr/local/bin/node
sudo ln -sfn /opt/node22/bin/npm /usr/local/bin/npm
sudo ln -sfn /opt/node22/bin/npx /usr/local/bin/npx
sudo ln -sfn /opt/node22/bin/corepack /usr/local/bin/corepack
corepack enable
corepack prepare pnpm@10.33.0 --activate
node --version
pnpm --version
```

TUNA 当前没有 npm registry 端点，npm 包使用官方 `https://registry.npmjs.org/`。APT、Cargo、Rustup 和 Node.js 运行时继续使用 TUNA。

### 2.4 Rust

```bash
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
./scripts/use-tuna-env.sh rustc --version
./scripts/use-tuna-env.sh cargo --version
```

## 3. 数据库

### 3.1 创建角色和数据库

```bash
sudo -u postgres psql
```

```sql
CREATE ROLE openluogu LOGIN PASSWORD 'openluogu_dev';
CREATE DATABASE openluogu OWNER openluogu;
\q
```

测试连接：

```bash
PGPASSWORD=openluogu_dev psql \
  -h 127.0.0.1 -U openluogu -d openluogu \
  -c 'select current_database(), current_user;'
```

### 3.2 Migration

Rust API 启动时会自动执行 `migrations/` 中没有应用过的 migration。不要手工修改已经部署的 migration；schema 修正必须新增文件。

检查 migration：

```bash
PGPASSWORD=openluogu_dev psql \
  -h 127.0.0.1 -U openluogu -d openluogu \
  -c 'select version, description, success from _sqlx_migrations order by version;'
```

## 4. 配置

复制开发配置：

```bash
cp .env.example .env
```

| 变量 | 默认值 | 说明 |
|---|---|---|
| `DATABASE_URL` | `postgres://openluogu:openluogu_dev@127.0.0.1:5432/openluogu` | API 与 worker 共用 |
| `API_BIND` | `127.0.0.1:8080` | API 监听地址 |
| `WEB_ORIGIN` | `http://127.0.0.1:3000` | CORS 允许的 Web 来源 |
| `ADMIN_USERNAME` | `admin` | 首次启动创建的管理员用户名 |
| `ADMIN_PASSWORD` | `OpenLuogu2026!` | 首次启动创建的管理员密码 |
| `JUDGE_WORKER_ID` | `local-1` | 判题 worker 唯一名称 |
| `JUDGE_POLL_MS` | `400` | 判题轮询间隔 |
| `JUDGE_SANDBOX` | `bwrap` | 沙箱类型 |
| `OPENLUOGU_DATA_DIR` | `/var/lib/openluogu` | 运行数据目录 |

上线前至少修改：

```dotenv
ADMIN_PASSWORD=使用随机生成的高强度密码
API_BIND=127.0.0.1:8080
WEB_ORIGIN=https://你的域名
```

`.env` 已被 Git 忽略。不要将生产密码、数据库连接串或 Cookie 提交到仓库。

## 5. 安装项目依赖

```bash
git clone https://github.com/TNTnext/OpenLuogu.git
cd OpenLuogu
cp .env.example .env
pnpm install
```

Cargo 依赖由仓库级 `.cargo/config.toml` 自动切换到 TUNA。

## 6. 启动开发环境

需要三个终端。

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

访问：

- 首页：<http://127.0.0.1:3000>
- 题库：<http://127.0.0.1:3000/problem/list>
- 帮助中心：<http://127.0.0.1:3000/help>
- API 就绪检查：<http://127.0.0.1:8080/health/ready>

## 7. 首次验证

### 7.1 API 与一次真实提交

```bash
./scripts/smoke-api.sh
```

成功时输出类似：

```json
{
  "status": "accepted",
  "score": 100
}
```

### 7.2 判题状态矩阵

```bash
./scripts/smoke-judge.sh
```

该脚本会依次验证：

- `AC`：正确求和程序。
- `WA`：固定输出错误答案。
- `TLE`：超过 CPU 限制。
- `RE`：程序主动终止。
- `CE`：源码无法编译。

### 7.3 多语言手工检查

使用默认管理员登录后，对题目 `A1000` 分别提交以下语言：

```text
c11, cpp17, cpp20, rust, go,
java17, java21, python312, pypy3, node20, node22
```

每个语言源码都应从标准输入读取两个整数并输出它们的和。若某语言失败，先确认对应工具在 worker 进程的 PATH 和沙箱挂载中可用。

## 8. 页面与常用流程

### 8.1 注册与登录

访问 `/register` 创建普通用户，或使用 `.env` 中配置的管理员账号登录。

浏览器会话使用 HttpOnly Cookie。写操作必须携带登录响应返回的 CSRF Token。API 客户端不要将浏览器 Cookie 或 CSRF Token写入日志。

### 8.2 浏览题目与提交

1. 打开 `/problem/list`。
2. 使用题号、标题或难度筛选。
3. 打开题目详情查看题面、输入输出说明和样例。
4. 选择语言，粘贴源码并提交。
5. 在 `/record/list` 查看状态。
6. 打开 `/record/{id}` 查看总分、编译输出和逐测试点结果。

### 8.3 评测状态

| 状态 | 含义 |
|---|---|
| `queued` | 已进入队列 |
| `judging` | 判题中 |
| `accepted` | 全部测试点通过 |
| `wrong_answer` | 输出与期望不一致 |
| `time_limit_exceeded` | CPU 或实际运行超限 |
| `memory_limit_exceeded` | 内存超限 |
| `runtime_error` | 非零退出或被信号终止 |
| `compile_error` | 编译失败 |
| `output_limit_exceeded` | 输出超过限制 |
| `system_error` | 判题基础设施错误 |

### 8.4 帮助与工单

- `/help`：查看帮助文章。
- `/ticket`：登录后提交反馈工单。
- `/class`：网校课程入口。
- `/training/list`：训练题单入口。
- `/contest/list`：比赛入口。
- `/discuss`：讨论区。
- `/article`：文章广场。

当前内容中心以只读浏览为主，完整编辑、互动和审核流程在后续里程碑交付。

### 8.5 管理后台

使用管理员账号登录后，从左侧导航进入 `/admin`：

1. 顶部指标卡显示注册用户、公开题目、累计提交和等待评测数量。
2. 用户表格显示用户名、邮箱、角色、状态和注册时间。
3. Rust API 会再次校验管理员角色；普通用户直接访问会得到 403 状态页，不能只靠隐藏按钮绕过。

当前后台为只读运营概览。用户封禁、内容编辑、举报审核、人工重测和系统配置写入属于后续版本，不应在未完成前通过关闭前端校验的方式暴露。

## 9. 生产构建

### 9.1 构建

```bash
pnpm build
./scripts/use-tuna-env.sh cargo build --release -p openluogu-api -p openluogu-judge
```

Next.js 使用 standalone 输出。运行前将静态资源复制到 standalone 目录：

```bash
cd apps/web
cp -a .next/static .next/standalone/apps/web/.next/static
if [ -d public ]; then
  cp -a public .next/standalone/apps/web/public
fi
```

启动 Web：

```bash
HOSTNAME=127.0.0.1 PORT=3000 \
  node .next/standalone/apps/web/server.js
```

如果 API 不在默认地址，构建 Web 前设置：

```bash
OPENLUOGU_API_ORIGIN=http://127.0.0.1:8080 pnpm build
```

### 9.2 进程管理

生产环境建议使用三个独立 systemd 服务：

- `openluogu-api`
- `openluogu-web`
- `openluogu-judge`

最低要求：

- API 与 Web 绑定回环地址，由 Caddy 或 Nginx 终止 TLS。
- Judge worker 使用独立低权限用户，不开放公网端口。
- 配置文件权限设为 `0600`。
- 日志交给 journald 或外部日志系统。
- 仅 API 和 worker 能访问 PostgreSQL。

示例 API 服务：

```ini
[Unit]
Description=OpenLuogu API
After=network.target postgresql.service

[Service]
Type=simple
User=openluogu
Group=openluogu
WorkingDirectory=/opt/openluogu
EnvironmentFile=/etc/openluogu/openluogu.env
ExecStart=/opt/openluogu/bin/openluogu-api
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

示例 Web 服务：

```ini
[Unit]
Description=OpenLuogu Web
After=network.target openluogu-api.service

[Service]
Type=simple
User=openluogu
Group=openluogu
WorkingDirectory=/opt/openluogu/apps/web
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3000
ExecStart=/opt/node22/bin/node /opt/openluogu/apps/web/.next/standalone/apps/web/server.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Judge worker 的环境文件必须包含 API 使用的同一个 `DATABASE_URL`。判题权限和宿主隔离应按 [PRD](PRD.md) 的安全要求单独加固。

## 10. 备份与升级

### 10.1 备份

至少备份：

```bash
pg_dump --format=custom --file=openluogu.dump "$DATABASE_URL"
tar -C /var/lib -czf openluogu-data.tar.gz openluogu
```

备份文件可能包含用户代码、邮箱和测试数据，必须加密并限制访问。

### 10.2 升级

1. 备份数据库和数据目录。
2. 拉取新版本。
3. 执行 `pnpm install` 和 release 构建。
4. 先停止 Web 和 Judge，再重启 API 以应用 migration。
5. 重启 Judge 和 Web。
6. 运行 `smoke-api.sh`、`smoke-judge.sh` 和关键页面检查。

数据库 migration 只追加。破坏性 schema 变更必须通过新主版本和迁移计划完成。

## 11. 常见问题

### API 无法连接数据库

检查：

```bash
ss -ltnp | grep 5432
PGPASSWORD=openluogu_dev psql -h 127.0.0.1 -U openluogu -d openluogu -c '\dt'
```

### Web 显示“API 尚未连接”

确认 API 正在运行，并直接访问：

```bash
curl http://127.0.0.1:8080/health/ready
```

### 提交一直是 queued

检查 judge worker：

```bash
ps -eo pid,args | grep openluogu-judge
journalctl -u openluogu-judge -n 100 --no-pager
```

同时确认 `judge_tasks` 中存在 pending 任务，Worker ID 没有重复占用异常租约。

### 判题提示 bubblewrap 不可用

```bash
command -v bwrap
bwrap --ro-bind / / --dev /dev --proc /proc true
```

WSL 或受限宿主可能关闭 user namespace。应在支持所需 namespace 的 Linux 环境运行判题。

### 编译器找不到

运行：

```bash
gcc --version
g++ --version
rustc --version
go version
javac -version
python3 --version
pypy3 --version
node --version
```

确认 worker 进程继承的 PATH 与登录 shell 一致。

### pnpm 在 `/mnt/c` 上出现权限问题

WSL 挂载的 NTFS 目录对文件权限和 inode 支持有限。可以把依赖目录放到 Linux 文件系统，再通过 bind mount 或 workspace 配置接入。不要把临时挂载目录提交到仓库。

## 12. 安全清单

公开部署前逐项确认：

- [ ] 已修改默认管理员密码。
- [ ] `.env`、数据库备份和日志不在 Git 中。
- [ ] API 和 Web 通过 TLS 反向代理访问。
- [ ] API 不直接暴露 PostgreSQL。
- [ ] Judge worker 使用独立低权限用户。
- [ ] 判题启用了网络隔离、资源限制和临时目录清理。
- [ ] 注册、登录、提交和工单具备限流。
- [ ] 管理员操作写入审计日志。
- [ ] 已设置数据库、上传目录和配置的备份计划。
- [ ] 已运行依赖许可证与 SBOM 检查。

## 13. 获取帮助

- 功能问题：查阅 [帮助中心文档](PRD.md) 或提交 GitHub Issue。
- 安全漏洞：按照 [SECURITY.md](../SECURITY.md) 私下报告。
- 开发贡献：阅读 [CONTRIBUTING.md](../CONTRIBUTING.md)。

OpenLuogu 使用 [MIT License](../LICENSE) 开源。
