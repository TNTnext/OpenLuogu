import { AppShell, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { AdminStats, AdminUser, ListResponse } from "@/lib/types";

export const metadata = { title: "管理后台" };

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return (
      <AppShell
        active="admin"
        user={user}
        title="管理后台"
        breadcrumb={[{ label: "管理后台" }]}
      >
        <div className="columba-content-wrap admin-page">
          <section className="l-card forbidden-card">
            <span className="forbidden-code">403</span>
            <h1>需要管理员权限</h1>
            <p>
              管理后台只在 Rust API 完成角色校验后返回数据。普通用户隐藏入口，同时服务端
              仍然执行严格的权限检查。
            </p>
            <Link className="l-button solid" href={user ? "/" : "/login"}>
              {user ? "返回主页" : "使用管理员账号登录"}
            </Link>
          </section>
        </div>
      </AppShell>
    );
  }

  const [stats, users] = await Promise.all([
    safeApiRequest<AdminStats>("/api/v1/admin/stats"),
    safeApiRequest<ListResponse<AdminUser>>("/api/v1/admin/users"),
  ]);
  const userItems = users.data?.items ?? [];

  return (
    <AppShell
      active="admin"
      user={user}
      title="管理后台"
      breadcrumb={[{ label: "管理后台" }]}
    >
      <div className="columba-content-wrap admin-page">
        <section className="l-card admin-heading-card">
          <div>
            <span className="admin-kicker">OPENLUOGU CONSOLE</span>
            <h1>管理后台</h1>
            <p>管理用户、题目、评测任务和站点配置。所有写操作必须经过 Rust API 鉴权。</p>
          </div>
          <div className="admin-heading-actions">
            <Link className="l-button quiet" href="/problem/list">查看题库</Link>
            <Link className="l-button solid" href="/record/list">判题队列</Link>
          </div>
        </section>

        {stats.error ? (
          <div className="ol-notice ol-notice-error">{stats.error}</div>
        ) : null}

        <div className="admin-grid">
          <article className="l-card admin-metric">
            <span className="metric-icon blue">用</span>
            <div>
              <small>注册用户</small>
              <strong>{stats.data?.users ?? "—"}</strong>
              <em>账户总量</em>
            </div>
          </article>
          <article className="l-card admin-metric">
            <span className="metric-icon green">题</span>
            <div>
              <small>公开题目</small>
              <strong>{stats.data?.problems ?? "—"}</strong>
              <em>已发布状态</em>
            </div>
          </article>
          <article className="l-card admin-metric">
            <span className="metric-icon purple">测</span>
            <div>
              <small>累计提交</small>
              <strong>{stats.data?.submissions ?? "—"}</strong>
              <em>全站评测记录</em>
            </div>
          </article>
          <article className="l-card admin-metric">
            <span className={`metric-icon ${(stats.data?.queued ?? 0) > 0 ? "orange" : "blue"}`}>
              队
            </span>
            <div>
              <small>等待评测</small>
              <strong>{stats.data?.queued ?? "—"}</strong>
              <em>当前队列任务</em>
            </div>
          </article>
        </div>

        <div className="layout admin-layout">
          <aside className="sidebar-container">
            <section className="l-card admin-menu-card">
              <h2 className="l-card-title">管理导航</h2>
              <nav>
                <a className="active" href="#overview"><span>总览</span><b>01</b></a>
                <a href="#users"><span>用户管理</span><b>02</b></a>
                <Link href="/problem/list"><span>题目管理</span><b>03</b></Link>
                <Link href="/contest/list"><span>比赛管理</span><b>04</b></Link>
                <Link href="/article"><span>内容审核</span><b>05</b></Link>
                <Link href="/class"><span>课程与订单</span><b>06</b></Link>
                <Link href="/ticket"><span>工单处理</span><b>07</b></Link>
              </nav>
            </section>
            <section className="l-card admin-system-card">
              <h2 className="l-card-title">系统状态</h2>
              <ul>
                <li><span>Rust API</span><b className="ok">在线</b></li>
                <li><span>PostgreSQL</span><b className="ok">已连接</b></li>
                <li><span>判题 Worker</span><b>按任务运行</b></li>
              </ul>
            </section>
          </aside>

          <div className="main">
            <section className="l-card admin-users-card" id="users">
              <div className="admin-table-head">
                <div>
                  <h2>用户管理</h2>
                  <span>最近 {userItems.length} 个账户</span>
                </div>
                <form className="admin-table-filter" action="/admin">
                  <input aria-label="搜索用户" placeholder="用户名 / 邮箱" />
                  <button className="l-button quiet" type="button">筛选</button>
                </form>
              </div>
              {users.error ? (
                <div className="ol-notice ol-notice-error">{users.error}</div>
              ) : null}
              {userItems.length ? (
                <div className="ol-table-wrap">
                  <table className="list-wrap table admin-users-table">
                    <thead>
                      <tr>
                        <th>用户</th>
                        <th>邮箱</th>
                        <th>角色</th>
                        <th>状态</th>
                        <th>注册时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userItems.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <div className="admin-user-cell">
                              <span>{(item.displayName || item.handle).slice(0, 1)}</span>
                              <div>
                                <b>{item.displayName}</b>
                                <small>@{item.handle}</small>
                              </div>
                            </div>
                          </td>
                          <td>{item.email || "未绑定"}</td>
                          <td>
                            <span className={`role-label ${item.role}`}>{item.role}</span>
                          </td>
                          <td>
                            <span className={`status-label ${item.status}`}>{item.status}</span>
                          </td>
                          <td>{formatDateTime(item.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="暂无用户" description="数据库中的用户会显示在这里。" />
              )}
            </section>

            <section className="l-card admin-audit-note" id="overview">
              <div>
                <h2>审计与安全</h2>
                <p>
                  所有管理操作必须记录操作人、目标、前后差异和请求 ID。判题 Worker 不暴露公网端口，
                  重新评测会生成新的 attempt 并保留旧结果。
                </p>
              </div>
              <span className="audit-shield">✓</span>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
