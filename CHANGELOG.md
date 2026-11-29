# Changelog

本项目使用语义化版本。重大公共 API、数据库 schema 和判题协议变化会在此记录。

## [0.1.0] - 2026-11-29

### Added

- 直接集成用户提供的洛谷桌面镜像壳，共 14 个壳与 44 个本地资源。
- Node.js 22 原生 HTTP/SSR 适配层，向镜像页面注入真实 API 数据。
- 桌面优先的最小宽度、视觉增强、登录按钮、用户菜单和响应式禁止策略。
- 首页、题库、题目、比赛、讨论、文章、训练、网校、记录、帮助、工单、
  API 页面和管理后台入口。
- Rust Axum API、PostgreSQL migration 和原创 seed 内容。
- Argon2id 密码、HttpOnly 会话、CSRF 和管理员角色校验。
- 题目列表、题面、Markdown/LaTeX、样例、语言选择和在线提交。
- PostgreSQL 判题队列、租约恢复、bubblewrap 隔离和逐测试点结果。
- C11、C++17/20、Rust、Go、Java 17/21、Python 3.12、PyPy3、
  Node.js 20/22 共 11 个语言 ID。
- AC、WA、TLE、MLE、RE、CE 状态矩阵烟测。
- 提交和工单的数据库级幂等键。
- 管理员统计、用户列表和服务端权限门禁。
- 清华 TUNA 的 Ubuntu、Node.js、Rust 镜像配置脚本。
- Node 单元测试、Playwright 桌面 E2E、Rust 测试和 GitHub Actions CI。
- MIT 许可证、README、PRD、框架、部署文档和素材来源清单。
- 首页、题目详情和管理后台桌面预览图。

### Changed

- 移除早期 React/Next.js 前端与共享 UI 包，改为直接维护镜像壳。
- 移除移动导航、移动测试和移动预览。
- 管理员后台改为复用镜像组件语言。
- 幂等写请求要求 `Idempotency-Key`。
- Judge 在租约过期时自动恢复任务，并将运行期 SIGKILL 归类为 MLE。

### Security

- 镜像导入时删除远程脚本、iframe、CSRF 快照、旧会话、移动导航和旧域名。
- Web 增加 CSP、COOP、nosniff、Referrer-Policy 和 Permissions-Policy。
- 代理限制请求体大小和 API 超时。
- Judge 禁网、只读系统目录、独立临时目录并限制输出。

### Known Limitations

- 管理后台当前为只读概览。
- 比赛、社区、训练与网校主要为浏览基础版。
- 尚未提供 Token、Webhook、支付、全文检索和完整 OpenAPI 生成。
- 生产级沙箱仍需 cgroup v2、seccomp、Landlock/nsjail 与持续逃逸测试。
