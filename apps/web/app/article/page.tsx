import { AppShell, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Article, ListResponse } from "@/lib/types";

export const metadata = { title: "文章广场" };

export default async function ArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const query = await searchParams;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Article>>("/api/v1/articles"),
  ]);
  const allItems = response.data?.items ?? [];
  const items = query.category
    ? allItems.filter((article) => article.category === query.category)
    : allItems;
  const categories = Array.from(new Set(allItems.map((article) => article.category)));

  return (
    <AppShell
      active="article"
      user={user}
      title="文章广场"
      breadcrumb={[{ label: "文章广场" }]}
    >
      <div className="columba-content-wrap article-page">
        <section className="l-card article-category-bar">
          <Link className={!query.category ? "active" : ""} href="/article">
            全部
          </Link>
          {categories.map((category) => (
            <Link
              className={query.category === category ? "active" : ""}
              href={`/article?category=${encodeURIComponent(category)}`}
              key={category}
            >
              {category}
            </Link>
          ))}
          <span className="article-actions">
            <Link href="/article">我的文章</Link>
            <Link className="l-button solid" href="/ticket">
              新建文章
            </Link>
          </span>
        </section>

        <div className="layout">
          <div className="main">
            <section className="l-card article-feed-card">
              <div className="list-summary">
                共 <strong>{items.length}</strong> 篇文章
              </div>
              {response.error ? (
                <div className="ol-notice ol-notice-error">{response.error}</div>
              ) : null}
              {items.length ? (
                <ol className="article-list article-feed">
                  {items.map((article, index) => (
                    <li key={article.id}>
                      <div className={`article-rank rank-${Math.min(index + 1, 4)}`}>
                        {index + 1}
                      </div>
                      <article>
                        <div className="article-meta-top">
                          <span className="category-label blue">{article.category}</span>
                          <span>{formatDateTime(article.publishedAt)}</span>
                        </div>
                        <h2>
                          <Link href={`/article/${encodeURIComponent(article.slug)}`}>
                            {article.title}
                          </Link>
                        </h2>
                        <p>{article.summary}</p>
                        <div className="article-footer">
                          <span>OpenLuogu 社区</span>
                          <span>{article.reactionCount} 赞</span>
                          <span>收藏</span>
                        </div>
                      </article>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState
                  title="暂无文章"
                  description="文章发布后会按发布时间显示在这里。"
                />
              )}
            </section>
          </div>

          <aside className="sidebar-container">
            <section className="l-card article-hot-card">
              <h2 className="l-card-title">精选合集</h2>
              <ul>
                <li><Link href="/article?category=算法">算法与数据结构</Link></li>
                <li><Link href="/article?category=题解">优质题解整理</Link></li>
                <li><Link href="/article?category=开发">OpenLuogu 开发日志</Link></li>
                <li><Link href="/article">竞赛与训练经验</Link></li>
              </ul>
            </section>
            <section className="l-card article-rule-card">
              <h2 className="l-card-title">写作规范</h2>
              <p>
                标题应准确描述内容；题解正文建议包含思路、复杂度、代码与易错点。
                Markdown 与 LaTeX 均会经过安全过滤。
              </p>
              <Link href="/help">阅读完整规范 →</Link>
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
