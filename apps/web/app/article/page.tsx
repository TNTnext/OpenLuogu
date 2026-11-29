import { AppShell, EmptyState, Panel } from "@openluogu/ui";
import { formatShortDate, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Article, ListResponse } from "@/lib/types";

export const metadata = { title: "文章广场" };

export default async function ArticlePage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Article>>("/api/v1/articles"),
  ]);
  const items = response.data?.items ?? [];
  return (
    <AppShell active="article" user={user} title="文章广场">
      <div className="ol-layout">
        {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
        {items.length ? (
          <div className="ol-grid ol-grid-main-aside">
            <div>
              {items.map((article) => (
                <Panel key={article.id}>
                  <article className="ol-home-article">
                    <div className="ol-article-cover" aria-hidden="true">
                      文
                    </div>
                    <div>
                      <h3>
                        <a href={`/article/${encodeURIComponent(article.slug)}`}>
                          {article.title}
                        </a>
                      </h3>
                      <p>{article.summary}</p>
                      <div className="ol-row ol-small ol-muted" style={{ marginTop: 6 }}>
                        <span>{article.category}</span>
                        <span>·</span>
                        <span>{article.reactionCount} 赞</span>
                        <span>·</span>
                        <span>{formatShortDate(article.publishedAt)}</span>
                      </div>
                    </div>
                  </article>
                </Panel>
              ))}
            </div>
            <aside>
              <Panel title="分类">
                <ul className="ol-list">
                  <li><a href="/article">全部</a></li>
                  <li><a href="/article?category=算法">算法</a></li>
                  <li><a href="/article?category=题解">题解</a></li>
                  <li><a href="/article?category=开发">开发</a></li>
                </ul>
              </Panel>
            </aside>
          </div>
        ) : (
          <Panel>
            <EmptyState title="暂无文章" description="文章发布后会以真实内容展示。" />
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
