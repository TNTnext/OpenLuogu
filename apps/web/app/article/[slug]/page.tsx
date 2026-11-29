import { AppShell, EmptyState, MarkdownContent } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ArticleDetail } from "@/lib/types";

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ArticleDetail>(`/api/v1/articles/${encodeURIComponent(slug)}`),
  ]);
  const article = response.data;

  return (
    <AppShell
      active="article"
      user={user}
      breadcrumb={[
        { label: "文章广场", href: "/article" },
        { label: article?.title ?? slug },
      ]}
    >
      <div className="columba-content-wrap detail-page article-detail-page">
        {!article ? (
          <section className="l-card">
            <EmptyState title="文章不可用" description={response.error ?? "文章不存在。"} />
          </section>
        ) : (
          <div className="layout">
            <div className="main">
              <article className="l-card article-detail-card">
                <header>
                  <span className="category-label blue">{article.category}</span>
                  <h1>{article.title}</h1>
                  <div className="article-byline">
                    <span className="detail-avatar">
                      {(article.author?.displayName || article.author?.handle || "O").slice(0, 1)}
                    </span>
                    <div>
                      <b>{article.author?.displayName || article.author?.handle || "OpenLuogu"}</b>
                      <small>发布于 {formatDateTime(article.publishedAt)}</small>
                    </div>
                  </div>
                </header>
                <p className="article-summary">{article.summary}</p>
                <div className="detail-markdown">
                  <MarkdownContent>{article.bodyMd}</MarkdownContent>
                </div>
                <footer className="article-reactions">
                  <button type="button">赞 {article.reactionCount}</button>
                  <button type="button">收藏</button>
                  <Link href="/ticket">举报</Link>
                </footer>
              </article>
            </div>
            <aside className="sidebar-container">
              <section className="l-card detail-side-card">
                <h2 className="l-card-title">文章信息</h2>
                <dl>
                  <div><dt>分类</dt><dd>{article.category}</dd></div>
                  <div><dt>作者</dt><dd>{article.author?.handle || "OpenLuogu"}</dd></div>
                  <div><dt>点赞</dt><dd>{article.reactionCount}</dd></div>
                </dl>
                <Link href="/article">返回文章广场 →</Link>
              </section>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  );
}
