import { AppShell, EmptyState, MarkdownContent } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { DiscussionDetail } from "@/lib/types";

export default async function DiscussionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<DiscussionDetail>(
      `/api/v1/discussions/${encodeURIComponent(id)}`,
    ),
  ]);
  const discussion = response.data;

  return (
    <AppShell
      active="discuss"
      user={user}
      breadcrumb={[
        { label: "讨论区", href: "/discuss" },
        { label: discussion?.title ?? id },
      ]}
    >
      <div className="columba-content-wrap detail-page discussion-detail-page">
        {!discussion ? (
          <section className="l-card">
            <EmptyState title="讨论不可用" description={response.error ?? "话题不存在。"} />
          </section>
        ) : (
          <div className="layout">
            <div className="main">
              <article className="l-card discussion-detail-card">
                <header>
                  <div className="thread-badges">
                    <span className="category-label blue">{discussion.category}</span>
                    {discussion.pinned ? <span className="pin-tag">置顶</span> : null}
                  </div>
                  <h1>{discussion.title}</h1>
                  <div className="thread-byline">
                    <span className="detail-avatar">
                      {(discussion.author?.displayName || discussion.author?.handle || "O").slice(0, 1)}
                    </span>
                    <div>
                      <b>{discussion.author?.displayName || discussion.author?.handle || "OpenLuogu"}</b>
                      <small>
                        {formatDateTime(discussion.createdAt)} · {discussion.viewCount} 次浏览
                      </small>
                    </div>
                  </div>
                </header>
                <div className="detail-markdown">
                  <MarkdownContent>{discussion.bodyMd}</MarkdownContent>
                </div>
                <footer className="thread-actions">
                  <button type="button">回复 {discussion.replyCount}</button>
                  <Link href="/ticket">举报</Link>
                </footer>
              </article>
              <section className="l-card reply-placeholder">
                <h2>参与讨论</h2>
                <p>回复编辑器将在登录后开放。当前版本已保护 CSRF 并由服务端校验用户状态。</p>
                <Link className="l-button solid" href={user ? "/discuss" : "/login"}>
                  {user ? "返回讨论区" : "登录后参与"}
                </Link>
              </section>
            </div>
            <aside className="sidebar-container">
              <section className="l-card detail-side-card">
                <h2 className="l-card-title">话题信息</h2>
                <dl>
                  <div><dt>板块</dt><dd>{discussion.category}</dd></div>
                  <div><dt>回复</dt><dd>{discussion.replyCount}</dd></div>
                  <div><dt>浏览</dt><dd>{discussion.viewCount}</dd></div>
                </dl>
                <Link href="/discuss">返回讨论区 →</Link>
              </section>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  );
}
