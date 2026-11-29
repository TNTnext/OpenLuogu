# 开发环境

## 1. 基准环境

- Ubuntu 24.04 LTS x86_64。
- Node.js 22 LTS。
- pnpm 10，通过 Corepack 激活。
- Rust stable，由仓库根目录 `rust-toolchain.toml` 固定组件。
- PostgreSQL 17；本机开发可使用系统兼容版本。
- 判题只在 Linux 上验收。

Windows 可以使用 WSL2。参考镜像放在 `fixtures/reference-frontend/`，该目录已被 Git 忽略，不得进入生产构建或对外静态目录。

## 2. TUNA 软件源

本仓库默认使用清华大学开源软件镜像站：

```text
https://mirrors.tuna.tsinghua.edu.cn/
```

### 2.1 Ubuntu APT

Ubuntu 24.04 的 `/etc/apt/sources.list.d/ubuntu.sources` 应同时将主源和安全源指向 TUNA：

```text
https://mirrors.tuna.tsinghua.edu.cn/ubuntu/
```

首次切换前备份原配置：

```bash
sudo cp /etc/apt/sources.list.d/ubuntu.sources \
  /etc/apt/sources.list.d/ubuntu.sources.bak
```

仓库提供幂等配置脚本，执行前会检查系统发行版和现有配置：

```bash
sudo ./scripts/configure-ubuntu-tuna.sh
sudo apt-get update
```

脚本只处理 Ubuntu 的 deb822 源文件，识别到非 Ubuntu 系统时退出。

### 2.2 Cargo

仓库级 `.cargo/config.toml` 将 crates.io 替换为 TUNA sparse registry：

```toml
[source.crates-io]
replace-with = "tuna"

[source.tuna]
registry = "sparse+https://mirrors.tuna.tsinghua.edu.cn/crates.io-index/"
```

在仓库内直接运行 Cargo 命令即可使用该配置。下载后的 crate 目录应位于：

```text
~/.cargo/registry/src/mirrors.tuna.tsinghua.edu.cn-*/
```

### 2.3 Rustup

Rustup 的发布清单与更新程序使用以下地址：

```text
RUSTUP_DIST_SERVER=https://mirrors.tuna.tsinghua.edu.cn/rustup
RUSTUP_UPDATE_ROOT=https://mirrors.tuna.tsinghua.edu.cn/rustup/rustup
```

使用仓库包装脚本运行 Cargo 时，环境变量会同时对子进程生效：

```bash
./scripts/use-tuna-env.sh cargo check --workspace
```

需要在当前 shell 内连续执行多条 Rust 命令时，可以加载环境：

```bash
source scripts/use-tuna-env.sh
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
```

安装或更新工具链时显式使用包装脚本：

```bash
./scripts/use-tuna-env.sh rustup toolchain install stable \
  --profile minimal --component rustfmt --component clippy
```

### 2.4 Node.js 依赖

Node.js 22 预编译运行时从 TUNA 的 `/nodejs-release/` 获取：

```text
https://mirrors.tuna.tsinghua.edu.cn/nodejs-release/
```

仓库脚本会解析 `latest-v22.x`，下载 Linux x64 或 arm64 压缩包，并使用同一镜像目录下的 `SHASUMS256.txt` 校验 SHA-256。默认安装到 `/opt/node22`；目标目录已存在时拒绝覆盖：

```bash
sudo ./scripts/install-node-tuna.sh
sudo ln -sfn /opt/node22/bin/node /usr/local/bin/node
sudo ln -sfn /opt/node22/bin/npm /usr/local/bin/npm
sudo ln -sfn /opt/node22/bin/npx /usr/local/bin/npx
sudo ln -sfn /opt/node22/bin/corepack /usr/local/bin/corepack
node --version
```

截至 2026-11-29，TUNA 没有公开可用的 npm registry 端点，访问 `/npm/` 返回 404。项目不得写入伪造的 TUNA npm 地址，也不强制开发者使用来源不明的第三方镜像。前端依赖使用官方 registry；脚本同时导出 Node 生态工具可识别的 TUNA 运行时镜像变量：

```bash
source scripts/use-tuna-env.sh
corepack enable
corepack prepare pnpm@10.33.0 --activate
pnpm install
```

`NODEJS_ORG_MIRROR` 和 `NVM_NODEJS_ORG_MIRROR` 只影响 Node.js 预编译产物下载，不改变 npm registry。该例外只适用于 npm 包；APT、Cargo、Rustup 和 Node.js 运行时仍使用 TUNA。

## 3. 数据库

本地角色和数据库应与 `.env.example` 一致：

```sql
CREATE ROLE openluogu LOGIN PASSWORD 'openluogu_dev';
CREATE DATABASE openluogu OWNER openluogu;
```

复制配置并启动 API：

```bash
cp .env.example .env
./scripts/use-tuna-env.sh cargo run -p openluogu-api
```

API 启动时运行只追加的 SQLx migration。禁止修改已发布的 migration，变更通过新文件完成。

## 4. 前端

```bash
pnpm install
pnpm --filter @openluogu/web dev
```

默认地址：

```text
Web: http://127.0.0.1:3000
API: http://127.0.0.1:8080
```

所有 API 调用必须经过 `/api/v1`。Web 进程不持有数据库凭据。

## 5. 判题

```bash
./scripts/use-tuna-env.sh cargo run -p openluogu-judge
```

开发机至少需要 gcc、g++、rustc、go、javac/java、python3、pypy3 和 node。判题容器化不在当前阶段实施；生产安全验收要求 cgroup v2、seccomp、Landlock 或经过评估的等价隔离链路。

API 和 worker 均启动后，可运行真实端到端烟测：

```bash
./scripts/smoke-api.sh
./scripts/smoke-judge.sh
```

## 6. 常见检查

```bash
apt-get policy ripgrep
grep -R "mirrors.tuna.tsinghua.edu.cn/ubuntu" /etc/apt/sources.list.d
sed -n '1,80p' .cargo/config.toml
find ~/.cargo/registry/src -maxdepth 1 -type d -name 'mirrors.tuna.tsinghua.edu.cn-*'
curl -I https://mirrors.tuna.tsinghua.edu.cn/crates.io-index/config.json
curl -I https://mirrors.tuna.tsinghua.edu.cn/nodejs-release/
curl -I https://mirrors.tuna.tsinghua.edu.cn/rustup/
```

提交前执行：

```bash
./scripts/use-tuna-env.sh cargo fmt --all --check
./scripts/use-tuna-env.sh cargo clippy --workspace --all-targets -- -D warnings
./scripts/use-tuna-env.sh cargo test --workspace
pnpm lint
pnpm typecheck
pnpm test
```
