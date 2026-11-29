# Contributing to OpenLuogu

感谢你帮助改进 OpenLuogu。提交代码、文档、设计或测试前，请先阅读 [AGENTS.md](AGENTS.md)、[产品需求](docs/PRD.md) 和 [框架说明](docs/FRAMEWORK.md)。

## 开发流程

1. 从 `main` 创建短生命周期分支：

   ```bash
   git switch -c feat/problem-filter
   ```

2. 完成一个可描述、可验证的改动。
3. 运行与改动相关的门禁。
4. 使用 Conventional Commits 提交：

   ```text
   feat(judge): classify compile timeout
   fix(auth): reject expired sessions
   docs: add native deployment guide
   ```

5. 创建 Pull Request，说明行为变化、风险、验证命令和截图。

## 分支与提交

- `feat/`：用户可见功能。
- `fix/`：缺陷修复。
- `docs/`：文档。
- `chore/`：构建、依赖和维护。
- `refactor/`：不改变外部行为的重构。
- `test/`：测试补齐。

一个提交解决一个问题。不要混入无关格式化、生成产物或本地配置。

## 必须运行的门禁

```bash
./scripts/use-tuna-env.sh cargo fmt --all --check
./scripts/use-tuna-env.sh cargo clippy --workspace --all-targets -- -D warnings
./scripts/use-tuna-env.sh cargo test --workspace
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

修改判题时还必须运行：

```bash
./scripts/smoke-api.sh
./scripts/smoke-judge.sh
```

UI 改动应附桌面截图。涉及登录、权限、提交、支付、管理操作或隐藏测试数据时，必须写明安全影响。

## 代码要求

### Rust

- 请求路径中不使用 `unwrap()` 或未处理 panic。
- HTTP DTO 与数据库实体分开。
- SQL 必须参数化，列表查询必须有稳定排序和上限。
- 领域错误映射为稳定 API 错误码。
- 权限检查在 Rust API 内执行。
- 资金、权限、判题和封榜逻辑需要回归测试。

### Web

- Web 不直接连接 PostgreSQL。
- 所有业务请求通过 `/api/v1`。
- 表单具备 label、键盘操作、错误和禁用状态。
- 状态不能只依赖颜色表达。
- Markdown 必须经过统一 sanitizer。
- 新页面需要覆盖 loading、empty、error 和未登录状态。
- 继续复用 `apps/web/mirror/` 的桌面壳与视觉，不引入 Next.js/React 重写。

### Judge

- 用户代码默认禁网、只读系统目录和独立临时目录。
- 编译与运行都设置时间、内存、进程、文件和输出上限。
- 编译器、测试数据和 checker 版本必须记录。
- 判题结果回写必须幂等。
- 不能接受用户提供的 Dockerfile、checker 可执行文件或宿主路径。

## 数据库

- migration 一旦合并和部署，不得改写。
- 修正通过新 migration 完成。
- 新表和时间字段使用 UTC。
- 删除用户采用可审计匿名化流程。
- 隐藏测试数据、真实用户数据和凭据不得进入仓库。

## 素材与许可证

- 项目使用 MIT License。
- 只提交原创或授权兼容的代码、图片、字体和文档。
- 不复制原在线评测平台的商标、用户内容、头像、题面或远程脚本。
- `fixtures/reference-frontend/` 只用于本地视觉分析，保持 Git 忽略。

## Pull Request 检查

- [ ] 改动范围明确。
- [ ] 已更新相关文档。
- [ ] 已运行适用门禁。
- [ ] 无 `.env`、密钥、Cookie、用户数据或隐藏测试数据。
- [ ] UI 改动附截图。
- [ ] 公共 API、schema、判题协议或部署拓扑变化已添加 ADR。
