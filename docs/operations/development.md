# 开发环境

## 1. 工具版本

| 工具 | 版本 |
|---|---|
| Node.js | 22 LTS |
| pnpm | 10.33.0 |
| Rust | stable，最低 1.85 |
| PostgreSQL | 16 或 17 |
| Playwright Chromium | 1.55.1 配套版本 |

Ubuntu：

```bash
sudo ./scripts/configure-ubuntu-tuna.sh
sudo apt-get update
sudo apt-get install -y \
  build-essential pkg-config libssl-dev postgresql postgresql-client \
  bubblewrap curl jq git python3 python3-pip pypy3 default-jdk golang-go
sudo ./scripts/install-node-tuna.sh
export PATH="/opt/node22/bin:$PATH"
corepack enable
corepack prepare pnpm@10.33.0 --activate
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
```

## 2. 初始化

```bash
git clone https://github.com/TNTnext/OpenLuogu.git
cd OpenLuogu
cp .env.example .env
pnpm install
```

创建开发数据库：

```bash
sudo -u postgres psql -c \
  "CREATE ROLE openluogu LOGIN PASSWORD 'openluogu_dev';"
sudo -u postgres psql -c \
  "CREATE DATABASE openluogu OWNER openluogu;"
```

API 启动时自动执行 migration 和 seed。

## 3. 三进程开发

```bash
# terminal 1
./scripts/use-tuna-env.sh cargo run -p openluogu-api

# terminal 2
./scripts/use-tuna-env.sh cargo run -p openluogu-judge

# terminal 3
pnpm dev
```

Web 使用 `node --watch`。镜像页面和 public 资源改动会直接影响下一次页面请求；
Rust 进程需要按 Cargo watch 或手动重启。

## 4. 前端开发

前端不是 React/Next.js 项目。关键文件：

| 文件 | 改动范围 |
|---|---|
| `apps/web/mirror/site/pages/*.html` | 用户提供的 21 个完整镜像页面 |
| `apps/web/src/mirror-view.mjs` | 在各页面已有 DOM 中替换真实字段和列表行 |
| `apps/web/src/html.mjs` | 镜像清理、导航、品牌和会话 |
| `apps/web/src/routes.mjs` | canonical path 与旧链接别名 |
| `apps/web/src/data.mjs` | API 代理和会话上下文 |
| `apps/web/src/markdown.mjs` | Markdown/LaTeX |
| `apps/web/public/openluogu.css` | 交互补丁样式 |
| `apps/web/public/openluogu.js` | 渐进增强交互 |
| `apps/web/mirror/manifest.json` | 页面键与资源索引 |

### 页面改动流程

1. 确认所需页面是否已在 `mirror/site/pages` 中。
2. 在 `mirror-view.mjs` 中定位该页面已有节点并替换数据。
3. 只有交互补丁才写入 `openluogu.css` 和 `openluogu.js`。
4. 更新 `server.mjs` 的 API 聚合和 `routes.mjs` 的路径映射。
5. 添加 Node 单测与桌面 E2E。
6. 重新生成真实预览图。

不要重新引入 Next.js、React、Tailwind Dashboard 模板或独立移动布局。

## 5. 镜像重新导入

原始压缩包只在本地分析，不提交：

```bash
mkdir -p fixtures/reference-frontend
unzip -q luogu-mirror-20261129.zip -d fixtures/reference-frontend
pnpm --filter @openluogu/web import:mirror
```

脚本会更新 21 个页面、资源和 provenance。执行后必须人工检查：

- 无远程脚本。
- 无旧 CSRF、账号、Cookie 和用户内容。
- 无移动导航。
- 无旧域名、商标和版权文字。
- 站内链接无 `target="_blank"`。
- 资源哈希和来源仍存在。

然后运行完整检查与截图，确认没有把人工清理覆盖掉。

## 6. 常用检查

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

Playwright 首次安装：

```bash
pnpm --filter @openluogu/web exec playwright install chromium
```

生成真实预览：

```bash
OPENLUOGU_ADMIN_USERNAME=admin \
OPENLUOGU_ADMIN_PASSWORD='OpenLuogu2026!' \
pnpm previews
```

输出：

```text
docs/assets/openluogu-preview.png
docs/assets/openluogu-preview-problem.png
docs/assets/openluogu-preview-admin.png
```

## 7. 后端开发

### 目录

| 目录 | 职责 |
|---|---|
| `crates/api/src/routes.rs` | HTTP handler、SQL 事务和响应 |
| `crates/api/src/auth.rs` | 密码、会话和角色 |
| `crates/api/src/error.rs` | 稳定错误映射 |
| `crates/api/src/seed.rs` | 原创演示数据 |
| `crates/domain` | DTO 和语言矩阵 |
| `crates/judge` | worker、沙箱、结果回写 |

### 新增 API

1. 在 PRD 定义行为。
2. 定义显式请求/响应 DTO。
3. 写 migration（如有 schema 变化）。
4. 在事务中实现业务。
5. 鉴权、CSRF、幂等和审计按需加入。
6. 更新 Web、OpenAPI、烟测和文档。

### 错误

统一使用：

```json
{
  "error": {
    "code": "STABLE_CODE",
    "message": "用户可读消息",
    "requestId": "..."
  }
}
```

不得把 SQLx 错误、panic、文件路径或内部堆栈返回给浏览器。

## 8. Judge 开发

本地必须使用 Linux。核心要求：

- 任务领取在事务中使用 `FOR UPDATE SKIP LOCKED`。
- 过期 `running` 任务恢复为 `pending`。
- 编译与运行都设置上限。
- 禁网、只读系统和独立临时目录。
- 状态分类稳定。
- 结果回写幂等。
- 新语言同时更新 domain、Judge adapter、Web 下拉和文档。

运行：

```bash
./scripts/smoke-judge.sh
```

不要把脚本通过当成生产沙箱验收。公网多租户环境仍需 cgroup v2、seccomp、
Landlock/nsjail 和独立主机。

## 9. 数据库

查看 migration：

```bash
ls migrations
psql "$DATABASE_URL" -c '\dt'
```

新建 migration：

```text
migrations/0004_short_description.sql
```

规则：

- 只追加。
- 使用 UTC 时间。
- 新查询有上限和稳定排序。
- 不提交数据库 dump、真实用户数据或隐藏测试数据。
- 空库和上一版本快照都测试。

## 10. 故障

### Node 语法或资源失败

```bash
pnpm typecheck
pnpm lint
```

### E2E 浏览器缺失

```bash
pnpm --filter @openluogu/web exec playwright install chromium
```

### 端口占用

```bash
ss -lntp | grep -E '3000|8080|5432'
```

### API 未启动

```bash
curl -v http://127.0.0.1:8080/health/ready
```

### 判题一直排队

```bash
psql "$DATABASE_URL" -c \
  "select status, count(*) from judge_tasks group by status;"
```
