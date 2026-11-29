import { AppShell } from "@openluogu/ui";
import Link from "next/link";
import { formatShortDate, getCurrentUser, safeApiRequest } from "@/lib/api";
import type {
  Article,
  Contest,
  Discussion,
  ListResponse,
  ProblemSummary,
} from "@/lib/types";

export default async function HomePage() {
  const [user, problems, contests, discussions, articles] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<ProblemSummary>>("/api/v1/problems?limit=6"),
    safeApiRequest<ListResponse<Contest>>("/api/v1/contests"),
    safeApiRequest<ListResponse<Discussion>>("/api/v1/discussions"),
    safeApiRequest<ListResponse<Article>>("/api/v1/articles"),
  ]);

  const error =
    problems.error ?? contests.error ?? discussions.error ?? articles.error;
  const problemItems = problems.data?.items ?? [];
  const contestItems = contests.data?.items ?? [];
  const discussionItems = discussions.data?.items ?? [];
  const articleItems = articles.data?.items ?? [];
  const chartValues = [
    problemItems.length,
    contestItems.length,
    discussionItems.length,
    articleItems.length,
    problemItems.length + discussionItems.length,
  ];
  const chartMax = Math.max(...chartValues, 1);

  return (
    <AppShell active="home" user={user}>
      <div className="lg-index-content home-page">
        {error ? (
          <div className="ol-notice ol-notice-error" role="status">
            数据服务暂未连接：{error}。启动 Rust API 与 PostgreSQL 后会自动恢复真实内容。
          </div>
        ) : null}

        <div className="home-hero-row">
          <section className="lg-article home-banner-card">
            <div className="home-banner-copy">
              <span className="home-kicker">OPENLUOGU · 自托管算法学习社区</span>
              <h1>在代码与思考之间，找到每一次进步。</h1>
              <p>
                题库、评测、比赛、讨论、训练与网校，从一个清爽而熟悉的工作台开始。
              </p>
              <div className="home-banner-actions">
                <Link className="ol-button ol-button-primary" href="/problem/list">
                  开始做题
                </Link>
                <Link className="ol-button ol-button-quiet" href="/contest/list">
                  查看比赛
                </Link>
              </div>
            </div>
            <div className="home-code-window" aria-hidden="true">
              <div className="window-dots">
                <i />
                <i />
                <i />
              </div>
              <pre>
                <code>
                  <span className="code-keyword">while</span> (learning) {"{"}
                  {"\n"}  think();{"\n"}  code();{"\n"}  improve();
                  {"\n"}
                  {"}"}
                </code>
              </pre>
            </div>
          </section>

          <aside className="lg-article home-user-card">
            <div className="home-avatar">
              {(user?.displayName || user?.handle || "O").slice(0, 1).toUpperCase()}
            </div>
            <h2>{user?.displayName || user?.handle || "欢迎来到 OpenLuogu"}</h2>
            <p className="user-meta">
              {user ? "今天也写一道题吧" : "登录后同步评测与学习进度"}
            </p>
            <div className="fortune">
              <span className="fortune-level">§ 宜 · 精进 §</span>
              <strong>保持好奇，先读题再编码</strong>
              <p>今日建议：完成一道基础题，再尝试一道需要推论的题目。</p>
            </div>
            {user ? (
              <Link className="home-profile-link" href="/record/list">
                查看我的评测记录 →
              </Link>
            ) : (
              <Link className="ol-button ol-button-primary" href="/login">
                登录 / 注册
              </Link>
            )}
          </aside>
        </div>

        <div className="home-tool-row">
          <section className="lg-article home-jump-card">
            <h2>问题跳转</h2>
            <form action="/problem/list" className="jump-form">
              <input
                aria-label="输入题号搜索题目"
                name="q"
                placeholder="例：A1000，可跳至 A+B"
              />
              <div className="jump-actions">
                <button className="l-button danger" type="submit">
                  跳转
                </button>
                <Link className="l-button solid" href="/problem/list">
                  随机跳题
                </Link>
              </div>
              <span className="muted-tip">支持题号与题目名称关键词</span>
            </form>
          </section>

          <section className="lg-article home-stat-card">
            <div className="home-stat-summary">
              <span>站点概览</span>
              <strong>{problemItems.length + contestItems.length + discussionItems.length}</strong>
              <small>项公开内容</small>
            </div>
            <div className="mini-chart" aria-label="各类内容数量概览">
              {chartValues.map((value, index) => (
                <span
                  key={index}
                  style={{ height: `${Math.max(8, (value / chartMax) * 100)}%` }}
                  title={`${value} 项`}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="home-body-layout">
          <aside className="home-side-column">
            <section className="lg-article">
              <h2>推荐题目</h2>
              {problemItems.length ? (
                <ol className="home-problem-rank">
                  {problemItems.slice(0, 6).map((problem) => (
                    <li key={problem.id}>
                      <span className={`rank-dot difficulty-${problem.difficulty}`} />
                      <Link href={`/problem/${encodeURIComponent(problem.slug)}`}>
                        <b>{problem.slug}</b>
                        {problem.title}
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="home-empty-copy">题库发布后会在这里推荐题目。</p>
              )}
              <Link className="card-more" href="/problem/list">
                查看完整题库 →
              </Link>
            </section>

            <section className="lg-article">
              <h2>快捷入口</h2>
              <div className="home-quick-links">
                <Link href="/training/list">训练题单</Link>
                <Link href="/class">OpenLuogu 网校</Link>
                <Link href="/help">帮助中心</Link>
                <Link href="/ticket">提交工单</Link>
              </div>
            </section>
          </aside>

          <section className="home-main-column">
            <div className="lg-article">
              <div className="home-section-title">
                <h2>近期比赛</h2>
                <Link href="/contest/list">全部比赛 →</Link>
              </div>
              {contestItems.length ? (
                <div className="home-contest-stack">
                  {contestItems.slice(0, 3).map((contest, index) => (
                    <article
                      className={`home-contest ${
                        contest.status === "running"
                          ? "success"
                          : contest.status === "upcoming"
                            ? "warning"
                            : ""
                      }`}
                      key={contest.id}
                    >
                      <header>
                        <h3>
                          <Link href={`/contest/${encodeURIComponent(contest.slug)}`}>
                            {contest.title}
                          </Link>
                        </h3>
                      </header>
                      <div className="contest-info">
                        <div className="contest-state">
                          <b>{contest.kind.toUpperCase()}</b>
                          <span>{index === 0 ? "最近赛程" : "公开赛事"}</span>
                        </div>
                        <span>{contest.participantCount} 人已关注</span>
                        <span className="dates">{formatShortDate(contest.startsAt)}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="home-empty-copy">赛事发布后会显示在这里。</p>
              )}
            </div>

            <div className="lg-article">
              <div className="home-section-title">
                <h2>社区动态</h2>
                <Link href="/discuss">进入讨论区 →</Link>
              </div>
              {discussionItems.length ? (
                <ul className="discussion-feed">
                  {discussionItems.slice(0, 6).map((discussion) => (
                    <li key={discussion.id}>
                      <span className="feed-avatar" aria-hidden="true">
                        {(discussion.category || "讨").slice(0, 1)}
                      </span>
                      <div>
                        <Link href={`/discuss/${discussion.id}`}>
                          {discussion.pinned ? "[置顶] " : ""}
                          {discussion.title}
                        </Link>
                        <div className="meta">
                          {discussion.category} · {discussion.viewCount} 次浏览
                        </div>
                      </div>
                      <span className="reply-count">{discussion.replyCount} 回复</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="home-empty-copy">发起第一个话题，和同学一起交流。</p>
              )}
            </div>

            <div className="lg-article">
              <div className="home-section-title">
                <h2>精选文章</h2>
                <Link href="/article">文章广场 →</Link>
              </div>
              {articleItems.length ? (
                <div className="home-article-grid">
                  {articleItems.slice(0, 3).map((article) => (
                    <article key={article.id}>
                      <span>{article.category}</span>
                      <h3>
                        <Link href={`/article/${encodeURIComponent(article.slug)}`}>
                          {article.title}
                        </Link>
                      </h3>
                      <p>{article.summary}</p>
                      <small>
                        {article.reactionCount} 赞 · {formatShortDate(article.publishedAt)}
                      </small>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="home-empty-copy">文章发布后会出现在这里。</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
