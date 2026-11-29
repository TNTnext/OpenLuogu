import { AppShell, EmptyState, Panel } from "@openluogu/ui";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { HelpArticle, ListResponse } from "@/lib/types";

export const metadata = { title: "帮助中心" };

export default async function HelpPage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<HelpArticle>>("/api/v1/help/articles"),
  ]);
  const items = response.data?.items ?? [];
  const grouped = new Map<string, HelpArticle[]>();
  for (const item of items) {
    const articles = grouped.get(item.category) ?? [];
    articles.push(item);
    grouped.set(item.category, articles);
  }
  return (
    <AppShell active="help" user={user} title="帮助中心">
      <div className="ol-layout">
        <Panel>
          <form className="ol-row" action="/help">
            <label className="ol-field" style={{ flex: 1 }}>
              <input
                name="q"
                placeholder="搜索帮助文档、常见问题"
                aria-label="搜索帮助文档"
              />
            </label>
            <button className="ol-button ol-button-primary" type="submit">
              搜索
            </button>
          </form>
        </Panel>
        {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
        {items.length ? (
          <div className="ol-grid ol-grid-2">
            {Array.from(grouped.entries()).map(([category, articles]) => (
              <Panel key={category} title={category}>
                <ul className="ol-list">
                  {articles.map((article) => (
                    <li key={article.id}>
                      <a className="ol-list-title" href={`/help/${encodeURIComponent(article.slug)}`}>
                        {article.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState title="暂无帮助文档" description="帮助中心初始化后会显示分类和文章。" />
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
