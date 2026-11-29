import { AppShell, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { formatShortDate, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { HelpArticle, ListResponse } from "@/lib/types";

export const metadata = { title: "帮助中心" };

const categoryDescriptions: Record<string, string> = {
  评测: "提交、编译、运行与评测结果说明。",
  账号: "注册、登录、安全与会话管理。",
  比赛: "报名、赛制、榜单与比赛规则。",
  网校: "选课、学习、订单与课程权益。",
  社区: "讨论、文章、举报与社区规范。",
};

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const query = await searchParams;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<HelpArticle>>("/api/v1/help/articles"),
  ]);
  const allItems = response.data?.items ?? [];
  const items = allItems.filter((article) => {
    if (query.category && article.category !== query.category) return false;
    if (query.q && !article.title.toLowerCase().includes(query.q.toLowerCase())) {
      return false;
    }
    return true;
  });
  const grouped = new Map<string, HelpArticle[]>();
  for (const item of items) {
    const articles = grouped.get(item.category) ?? [];
    articles.push(item);
    grouped.set(item.category, articles);
  }

  return (
    <AppShell
      active="help"
      user={user}
      title="帮助中心"
      breadcrumb={[{ label: "帮助中心" }]}
    >
      <div className="help-center-page">
        <header className="help-topbar">
          <Link className="help-logo" href="/help">
            <span>OL</span>
            <b>帮助中心</b>
          </Link>
          <nav aria-label="帮助中心导航">
            <Link className="active" href="/help">主站操作指南</Link>
            <Link href="/help?category=社区">社区规则</Link>
            <Link href="/help?category=评测">学术规范</Link>
            <Link href="/class">网校与付费服务</Link>
          </nav>
          <form action="/help" className="help-global-search">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="搜索帮助中心"
              name="q"
              defaultValue={query.q ?? ""}
              placeholder="搜索文档"
            />
            <kbd>Ctrl K</kbd>
          </form>
        </header>

        <div className="help-main">
          <div className="help-breadcrumb">
            <Link href="/">OpenLuogu</Link>
            <span>/</span>
            <span>帮助中心</span>
          </div>
          <section className="help-intro">
            <div>
              <span className="help-kicker">DOCUMENTATION</span>
              <h1>欢迎来到 OpenLuogu 帮助中心</h1>
              <p>
                这里汇总主站、评测、社区、比赛与网校的使用说明。新用户建议先阅读基础指南，
                再按功能查找所需文档。
              </p>
            </div>
            <form action="/help" className="help-hero-search">
              <input
                aria-label="搜索帮助文档"
                name="q"
                defaultValue={query.q ?? ""}
                placeholder="输入关键词，例如：提交代码、评测状态、课程"
              />
              <button type="submit">搜索</button>
            </form>
          </section>

          {response.error ? (
            <div className="ol-notice ol-notice-error">{response.error}</div>
          ) : null}

          {query.q ? (
            <div className="help-result-head">
              <h2>搜索结果</h2>
              <span>关键词 “{query.q}” · {items.length} 篇文档</span>
            </div>
          ) : (
            <div className="help-section-labels">
              <span>主站操作指南</span>
              <Link href="/help?category=社区">社区规则 →</Link>
              <Link href="/help?category=评测">学术规范 →</Link>
            </div>
          )}

          {items.length ? (
            <div className="help-category-grid">
              {Array.from(grouped.entries()).map(([category, articles]) => (
                <section className="help-category-card" key={category}>
                  <div className="help-category-icon">{category.slice(0, 1)}</div>
                  <h2>{category}</h2>
                  <p>{categoryDescriptions[category] ?? "OpenLuogu 官方使用说明。"}</p>
                  <ul>
                    {articles.map((article) => (
                      <li key={article.id}>
                        <Link href={`/help/${encodeURIComponent(article.slug)}`}>
                          <span>{article.title}</span>
                          <small>{formatShortDate(article.updatedAt)}</small>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link className="help-category-more" href={`/help?category=${category}`}>
                    查看该分类 →
                  </Link>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState
              title="没有找到帮助文档"
              description="尝试更短的关键词，或通过工单联系管理员。"
            />
          )}

          <section className="help-feedback">
            <div>
              <h2>没有解决你的问题？</h2>
              <p>提交工单，管理员会在后台处理，并记录完整的操作审计。</p>
            </div>
            <Link className="l-button solid" href="/ticket">
              联系我们
            </Link>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
