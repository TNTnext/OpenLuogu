# Security Policy

## Supported Versions

OpenLuogu 尚处于 `0.x` 阶段，只为最新 `main` 和最新发布版本提供安全修复。

| Version | Supported |
|---|---|
| `main` | Yes |
| Latest `0.x` release | Yes |
| Older snapshots | No |

## Reporting a Vulnerability

请使用 GitHub 私密安全报告：

<https://github.com/TNTnext/OpenLuogu/security/advisories/new>

报告中请包含：

- 受影响版本或 commit。
- 复现步骤和影响范围。
- 最小复现样本。
- 建议修复方式（如有）。

请勿在公开 Issue 中披露未修复漏洞、真实用户数据、Cookie、访问令牌、数据库连接串或隐藏测试数据。

维护者会先确认报告可复现性，再评估修复和披露计划。修复发布前请保持报告私密。

## High-Priority Areas

- 判题沙箱逃逸、资源限制绕过和宿主文件访问。
- 身份认证、会话固定、CSRF、权限提升和账号枚举。
- SQL 注入、Markdown XSS、SSRF 和任意文件读取。
- 隐藏测试数据、用户代码、密码哈希和令牌泄露。
- 管理操作审计缺失。
- 依赖供应链和发布包篡改。

## Deployment Guidance

- 修改默认管理员密码，限制 API 和数据库监听地址。
- 通过 TLS 反向代理暴露 Web 和 API。
- 判题 worker 使用独立低权限用户，不开放公网端口。
- 定期备份 PostgreSQL 和运行数据，并加密备份。
- 不要把 `.env`、日志、数据库 dump 或浏览器 profile 提交到 Git。

## Scope

以下问题通常不在安全奖励或紧急修复范围：

- 本地开发默认密码被用于未修改配置的公网实例。
- 缺少浏览器扩展或终端用户设备加固。
- 已明确标记为路线图、尚未实现的功能。
- 社会工程、物理访问或第三方平台自身漏洞。

安全问题不通过普通功能 Issue 跟踪。
