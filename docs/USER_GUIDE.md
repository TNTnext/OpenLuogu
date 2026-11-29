# OpenLuogu 使用与部署指南

本文面向部署者、管理员和本地开发者，覆盖 Ubuntu 原生安装、配置、启动、升级、
备份和故障排查。容器部署不在 v0.1 范围内。

## 1. 部署模型

OpenLuogu v0.1 由四个服务组成：

| 服务 | 默认地址 | 说明 |
|---|---|---|
| Web | `127.0.0.1:3000` | Node.js 镜像页面、DOM 字段注入和 API 代理 |
| API | `127.0.0.1:8080` | Rust Axum 业务接口 |
| Judge | 无监听端口 | Rust worker，轮询 PostgreSQL |
| PostgreSQL | `127.0.0.1:5432` | 主数据、会话和判题队列 |

生产环境只需通过 Caddy/Nginx 暴露 Web；API、Judge 和数据库留在本机或私网。

## 2. 环境要求

- Ubuntu 24.04 LTS x86_64 或兼容 Linux。
- 建议 4 核 CPU、8 GB 内存、20 GB 可用磁盘。
- Node.js 22 LTS。
- pnpm 10.33.0。
- Rust stable，包含 rustfmt 和 Clippy。
- PostgreSQL 16 或 17。
- 判题语言工具链与 `bubblewrap`。

Windows 与 macOS 可用于编辑和前端测试；判题验收必须在 Linux 完成。

## 3. 使用 TUNA 镜像

脚本会先把现有 APT 源备份为 `ubuntu.sources.bak`：

```bash
sudo ./scripts/configure-ubuntu-tuna.sh
sudo apt-get update
```

安装编译和运行依赖：

```bash
sudo apt-get install -y \
  build-essential pkg-config libssl-dev postgresql postgresql-client \
  bubblewrap curl jq git python3 python3-pip pypy3 default-jdk golang-go
```

Node.js 22：

```bash
sudo ./scripts/install-node-tuna.sh
export PATH="/opt/node22/bin:$PATH"
corepack enable
corepack prepare pnpm@10.33.0 --activate
```

Rust：

```bash
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
```

若系统已有工具链，确认版本：

```bash
node --version
pnpm --version
rustc --version
cargo --version
psql --version
bwrap --version
```

## 4. 数据库初始化

进入 PostgreSQL：

```bash
sudo -u postgres psql
```

创建角色和数据库：

```sql
CREATE ROLE openluogu LOGIN PASSWORD 'replace-with-a-strong-password';
CREATE DATABASE openluogu OWNER openluogu;
\q
```

可选地只允许本机 TCP：

```text
listen_addresses = '127.0.0.1'
```

连接串：

```text
postgres://openluogu:URL_ENCODED_PASSWORD@127.0.0.1:5432/openluogu
```

密码中的 `@`、`:`、`/` 等字符必须 URL 编码。

## 5. 项目安装

```bash
git clone https://github.com/TNTnext/OpenLuogu.git
cd OpenLuogu
cp .env.example .env
```

编辑 `.env`：

```dotenv
DATABASE_URL=postgres://openluogu:change-me@127.0.0.1:5432/openluogu
API_BIND=127.0.0.1:8080
WEB_ORIGIN=https://oj.example.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-this-before-first-start
JUDGE_WORKER_ID=judge-1
JUDGE_POLL_MS=400
JUDGE_SANDBOX=bwrap
OPENLUOGU_DATA_DIR=/var/lib/openluogu
```

Web 额外变量：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `HOST` | `0.0.0.0` | Web 绑定地址 |
| `PORT` | `3000` | Web 端口 |
| `OPENLUOGU_API_URL` | `http://127.0.0.1:8080` | Rust API 地址 |
| `OPENLUOGU_WEB_BODY_LIMIT` | `2097152` | 请求体上限 |
| `API_TIMEOUT_MS` | `8000` | Web 到 API 超时 |

安装 Node 依赖：

```bash
pnpm install --frozen-lockfile
```

## 6. 启动

### 开发模式

终端一：

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-api
```

终端二：

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-judge
```

终端三：

```bash
pnpm dev
```

打开 <http://127.0.0.1:3000>。

API 首次启动会：

1. 连接 PostgreSQL。
2. 执行 `migrations/`。
3. 创建原创示例题目、比赛、文章、课程和帮助文章。
4. 按 `ADMIN_USERNAME` 与 `ADMIN_PASSWORD` 创建本地管理员。

### 构建检查

```bash
pnpm build
cargo build --release -p openluogu-api -p openluogu-judge
```

`pnpm build` 不生成 Next.js 产物，它验证 21 个镜像页面、本地资源、SSR 入口和脚本。

## 7. systemd

以下示例假设项目位于 `/opt/OpenLuogu`，并使用专用运行用户。

```bash
sudo useradd --system --home /opt/OpenLuogu --shell /usr/sbin/nologin openluogu
sudo chown -R openluogu:openluogu /opt/OpenLuogu
```

### API

`/etc/systemd/system/openluogu-api.service`：

```ini
[Unit]
Description=OpenLuogu API
After=network.target postgresql.service

[Service]
Type=simple
User=openluogu
WorkingDirectory=/opt/OpenLuogu
EnvironmentFile=/opt/OpenLuogu/.env
ExecStart=/opt/OpenLuogu/target/release/openluogu-api
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

### Web

`/etc/systemd/system/openluogu-web.service`：

```ini
[Unit]
Description=OpenLuogu Web
After=network.target openluogu-api.service

[Service]
Type=simple
User=openluogu
WorkingDirectory=/opt/OpenLuogu/apps/web
EnvironmentFile=/opt/OpenLuogu/.env
Environment=PATH=/opt/node22/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=/opt/node22/bin/node src/server.mjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

### Judge

`/etc/systemd/system/openluogu-judge.service`：

```ini
[Unit]
Description=OpenLuogu Judge
After=network.target postgresql.service

[Service]
Type=simple
User=openluogu
WorkingDirectory=/opt/OpenLuogu
EnvironmentFile=/opt/OpenLuogu/.env
ExecStart=/opt/OpenLuogu/target/release/openluogu-judge
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

启动：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now openluogu-api openluogu-web openluogu-judge
sudo systemctl status openluogu-api openluogu-web openluogu-judge
```

## 8. Caddy 反向代理

```caddyfile
oj.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        -Server
    }
}
```

浏览器统一访问 Web。Web 会将 `/api/v1/*` 转发给 Rust API。

如果直接暴露 API 子域，必须单独配置 TLS、CORS 和限流；默认不建议这样做。

## 9. 首次登录

打开：

```text
https://oj.example.com/login
```

使用 `.env` 中的管理员账号。登录后侧栏出现“管理后台”。

上线前检查：

- 修改默认管理员密码。
- 确认访客访问 `/admin` 返回 403。
- 确认 Cookie 在 HTTPS 下带 `Secure`。当前版本如需强制 Secure，应在前置代理与 API
  配置层落实并在发布环境复验。
- 将示例内容替换为自有内容。
- 关闭不需要的公开注册能力（后续配置项）。

## 10. 多语言判题

支持：

- C11
- C++17 / C++20
- Rust
- Go
- Java 17 / 21
- Python 3.12
- PyPy3
- Node.js 20 / 22

验证工具链：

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

运行状态矩阵：

```bash
./scripts/smoke-api.sh
./scripts/smoke-judge.sh
```

预期最后显示：

```text
judge status matrix passed
```

判题 worker 使用临时目录和 bubblewrap。生产环境必须进一步限制 worker 的文件权限，
并使用独立低权限账号。

## 11. 管理员操作

v0.1 管理后台提供：

- 用户、题目、提交和工单概览。
- 最近用户列表。

完整内容编辑、审核、封禁、重测、比赛和系统配置属于后续里程碑。
任何新增管理接口都必须在 Rust API 校验角色并写审计日志。

## 12. 内容与素材

- 示例数据为 OpenLuogu 自建内容。
- 不复制真实平台用户头像、文章、题面和题解。
- 新图片、字体或样式必须记录来源和许可证。
- 导入前端资源清单见：

```text
apps/web/mirror/provenance.json
```

如果需要重新导入原始镜像，先阅读 `apps/web/scripts/import-mirror.mjs`。
导入脚本会清理脚本、CSRF、移动导航和旧域名；执行后应重新运行全部检查。

## 13. 备份与恢复

### 数据库备份

```bash
pg_dump \
  --format=custom \
  --file="/secure/backup/openluogu-$(date +%F-%H%M).dump" \
  "$DATABASE_URL"
```

### 恢复

先创建空数据库：

```bash
pg_restore --clean --if-exists --no-owner \
  --dbname="$DATABASE_URL" /secure/backup/openluogu.dump
```

### 文件

当前默认数据主要在 PostgreSQL。若后续启用上传、对象存储或测试数据目录，
必须同时备份 `OPENLUOGU_DATA_DIR` 并验证哈希。

建议：

- 每日自动备份。
- 备份加密并存储在不同主机。
- 定期在隔离环境恢复。
- 每次升级前创建数据库快照。

## 14. 升级

```bash
git fetch origin
git switch main
git pull --ff-only
pnpm install --frozen-lockfile
pnpm build
cargo build --release -p openluogu-api -p openluogu-judge
sudo systemctl restart openluogu-api openluogu-web openluogu-judge
```

API 启动时自动执行未应用 migration。正式环境应在停写窗口先备份，再升级，
并在新版本验证健康检查与判题烟测。

### migration 规则

- 已部署 migration 不改写。
- 新修正通过新的 migration 完成。
- 发布前在空库和上一版本备份上各执行一次。

## 15. 监控与日志

```bash
sudo journalctl -u openluogu-api -f
sudo journalctl -u openluogu-web -f
sudo journalctl -u openluogu-judge -f
```

健康检查：

```bash
curl -fsS http://127.0.0.1:8080/health/live
curl -fsS http://127.0.0.1:8080/health/ready
```

关注：

- API 5xx、超时和数据库连接失败。
- Judge 队列 pending 深度与 running 租约。
- migration 失败。
- 磁盘空间与 PostgreSQL 连接数。
- 登录失败和 403/429 增长。

## 16. 安全加固

上线前至少完成：

- 修改默认密码和数据库密码。
- API 与数据库只监听回环或私网。
- 使用 HTTPS 和 HSTS。
- Judge 使用独立低权限用户。
- 配置主机防火墙。
- 限制 SSH 来源与密码登录。
- 启用自动安全更新。
- 将 `.env` 权限设为 `600`。
- 检查 `git status` 无敏感文件。
- 对日志、数据库备份和运行目录设置最小权限。

当前版本尚未实现内建双因子认证、完整限流和支付，不能把这些能力写成已交付。

## 17. 故障排查

### Web 返回 502/504

```bash
curl -v http://127.0.0.1:8080/health/ready
sudo systemctl status openluogu-api
sudo journalctl -u openluogu-api -n 100
```

### 提交一直 queued

```bash
sudo systemctl status openluogu-judge
sudo journalctl -u openluogu-judge -n 100
psql "$DATABASE_URL" -c \
  "select status, count(*) from judge_tasks group by status;"
```

### TLE/RE/CE 状态异常

```bash
./scripts/smoke-judge.sh
bwrap --version
```

确认 worker 用户可执行对应语言工具链，且系统未禁止 user namespace。

### 登录后 CSRF 失败

- 确认浏览器与 API 使用同一站点。
- 确认前置代理没有删除 Cookie 或 `x-csrf-token`。
- 清除旧会话后重新登录。
- 确认系统时间准确。

### 管理后台 403

普通用户访问 `/admin` 返回 403 是预期行为。确认数据库用户 `role` 为 `admin`，
并重新登录刷新会话上下文。

### 页面样式或图片 404

```bash
pnpm --filter @openluogu/web build
```

检查 `apps/web/mirror/manifest.json`、`assets/` 和 `provenance.json` 是否完整。

## 18. 卸载

先停止服务并备份数据库：

```bash
sudo systemctl disable --now openluogu-api openluogu-web openluogu-judge
pg_dump --format=custom --file=/secure/backup/openluogu-final.dump "$DATABASE_URL"
```

在确认备份可恢复后再删除数据库角色、数据库和 `/opt/OpenLuogu`。
