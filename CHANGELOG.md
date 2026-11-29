# Changelog

All notable changes to OpenLuogu are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [Unreleased]

### Added

- Mirror-derived visual reconstruction for the home, problem list/detail, contest, discussion, article, training, online class and help center pages.
- Independent `/ti` practice entry with original OpenLuogu branding, recommended problems and training paths.
- Detail routes and Rust API endpoints for contests, discussions, articles, trainings, courses and help articles.
- Read-only administration overview at `/admin` with server-side role enforcement, metrics and user management table.
- Desktop, problem, admin and mobile preview images generated from the running application.

### Changed

- Shared application shell now follows the measured 56 px top bar, 64 px expandable sidebar and mirror-style card density.
- Public pages and responsive layouts were rebuilt around real API data with original OpenLuogu content and branding.
- PRD, framework, contribution and usage documentation now separate shipped v0.1 capabilities from the 1.0 roadmap.

### Planned

- Full administration console and moderation workflows.
- Contest registration, scoreboard, freeze, Q&A and virtual participation.
- Community replies, reactions, follows, bookmarks and reports.
- Training progress, course chapters and learning entitlements.
- Scoped API tokens, rate limiting, webhooks and SDK.
- cgroup v2, seccomp, Landlock and multi-host judge scheduling.

## [0.1.0] - 2026-11-29

### Added

- Next.js 22 web application and shared UI package.
- Rust Axum API with PostgreSQL and SQLx migrations.
- Registration, login, logout, HttpOnly sessions and CSRF checks.
- Problem list, detail, Markdown/LaTeX samples and seeded content.
- Submission queue, judge leases and per-test-case results.
- Bubblewrap-backed compile and runtime sandboxing.
- Language adapters for C11, C++17, C++20, Rust, Go, Java 17, Java 21, Python 3.12, PyPy3, Node.js 20 and Node.js 22.
- AC, WA, TLE, RE and CE smoke coverage.
- Home, problem, record, community, training, course, help and ticket pages.
- TUNA APT, Cargo, Rustup and Node.js runtime setup.
- CI, MIT license, usage documentation and desktop/mobile preview screenshots.
