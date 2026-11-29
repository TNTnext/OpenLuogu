import { AppShell, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Discussion, ListResponse } from "@/lib/types";

export const metadata = { title: "讨论区" };

export default async function DiscussionPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const query = await searchParams;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Discussion>>("/api/v1/discussions"),
  ]);
  const allItems = response.data?.items ?? [];
  const items = allItems.filter((discussion) => {
    if (query.category && discussion.category !== query.category) return false;
    if (query.q && !discussion.title.toLowerCase().includes(query.q.toLowerCase())) {
      return false;
    }
    return true;
  });
  const categories = Array.from(new Set(allItems.map((item) => item.category)));

  return (
    <AppShell
      active="discuss"
      user={user}
      title="讨论区"
      breadcrumb={[{ label: "讨论区" }]}
    >
      <div className="columba-content-wrap discuss-page">
        <div className="layout">
          <aside className="sidebar-container">
            <section className="l-card forum-sidebar">
              <h2 className="l-card-title">全部板块</h2>
              <nav>
                <Link className={!query.category ? "active" : ""} href="/discuss">
                  <span>全部讨论</span>
                  <b>{allItems.length}</b>
                </Link>
                {categories.map((category) => (
                  <Link
                    className={query.category === category ? "active" : ""}
                    href={`/discuss?category=${encodeURIComponent(category)}`}
                    key={category}
                  >
                    <span>{category}</span>
                    <b>{allItems.filter((item) => item.category === category).length}</b>
                  </Link>
                ))}
                <Link href="/help">
                  <span>社区规范</span>
                  <b>→</b>
                </Link>
              </nav>
            </section>
            <section className="l-card forum-tip">
              <h2 className="l-card-title">社区提示</h2>
              <p>先搜索已有内容，再发起新话题。题目求助请附上思路与错误信息。</p>
              <Link className="l-button quiet" href="/ticket">
                联系管理员
              </Link>
            </section>
          </aside>

          <div className="main">
            <section className="l-card forum-main">
              <div className="forum-header">
                <div>
                  <h1>{query.category || "全部讨论"}</h1>
                  <span>{items.length} 个公开话题</span>
                </div>
                <form className="forum-search" action="/discuss">
                  {query.category ? (
                    <input type="hidden" name="category" value={query.category} />
                  ) : null}
                  <input
                    aria-label="搜索讨论"
                    name="q"
                    defaultValue={query.q ?? ""}
                    placeholder="搜索讨论"
                  />
                  <button className="l-button solid" type="submit">
                    搜索
                  </button>
                </form>
              </div>

              {response.error ? (
                <div className="ol-notice ol-notice-error">{response.error}</div>
              ) : null}

              {items.length ? (
                <ul className="thread-list forum-thread-list">
                  <li className="thread-list-head" aria-hidden="true">
                    <span>主题</span>
                    <span>板块</span>
                    <span>回复 / 浏览</span>
                    <span>最后活动</span>
                  </li>
                  {items.map((discussion) => (
                    <li key={discussion.id}>
                      <div className="thread-title">
                        <Link href={`/discuss/${discussion.id}`}>
                          {discussion.pinned ? <span className="pin-tag">置顶</span> : null}
                          {discussion.title}
                        </Link>
                        <div className="meta">由 OpenLuogu 社区发布</div>
                      </div>
                      <div className="thread-category">
                        <span className="category-label blue">{discussion.category}</span>
                      </div>
                      <div className="thread-views">
                        <b>{discussion.replyCount}</b> / {discussion.viewCount}
                      </div>
                      <time>{formatDateTime(discussion.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="暂无匹配讨论"
                  description="更换板块或关键词；数据库中的新话题会自动显示。"
                />
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
