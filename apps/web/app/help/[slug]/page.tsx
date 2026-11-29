import { AppShell, EmptyState, MarkdownContent } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { HelpArticleDetail, HelpArticle, ListResponse } from "@/lib/types";

export default async function HelpArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, article, related] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<HelpArticleDetail>(
      `/api/v1/help/articles/${encodeURIComponent(slug)}`,
    ),
    safeApiRequest<ListResponse<HelpArticle>>("/api/v1/help/articles"),
  ]);
  const item = article.data;

  return (
    <AppShell
      active="help"
      user={user}
      breadcrumb={[
        { label: "帮助中心", href: "/help" },
        { label: item?.title ?? slug },
      ]}
    >
      <div className="columba-content-wrap detail-page help-detail-page">
        {!item ? (
          <section className="l-card">
            <EmptyState title="文档不可用" description={article.error ?? "帮助文档不存在。"} />
          </section>
        ) : (
          <div className="layout">
            <aside className="sidebar-container">
              <section className="l-card help-detail-side">
                <h2 className="l-card-title">帮助中心</h2>
                <nav>
                  {(related.data?.items ?? []).map((entry) => (
                    <Link
                      className={entry.slug === item.slug ? "active" : ""}
                      href={`/help/${encodeURIComponent(entry.slug)}`}
                      key={entry.id}
                    >
                      {entry.title}
                    </Link>
                  ))}
                </nav>
              </section>
            </aside>
            <div className="main">
              <article className="l-card help-article-content">
                <div className="help-article-meta">
                  <span className="category-label blue">{item.category}</span>
                  <span>更新于 {formatDateTime(item.updatedAt)}</span>
                </div>
                <h1>{item.title}</h1>
                <div className="detail-markdown">
                  <MarkdownContent>{item.bodyMd}</MarkdownContent>
                </div>
                <footer>
                  <span>这篇文档有帮助吗？</span>
                  <button type="button">有帮助</button>
                  <Link href="/ticket">仍需帮助</Link>
                </footer>
              </article>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
