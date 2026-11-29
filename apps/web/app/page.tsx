import {
  AppShell,
  DifficultyBadge,
  EmptyState,
  Panel,
  StatBlock,
} from "@openluogu/ui";
import Link from "next/link";
import { formatShortDate, getCurrentUser, safeApiRequest } from "@/lib/api";
import type {
  Article,
  Contest,
  Discussion,
  ProblemSummary,
  ListResponse,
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

  return (
    <AppShell active="home" user={user}>
      <div className="ol-layout">
        {error ? (
          <div className="ol-notice ol-notice-error" role="status">
            API 尚未连接：{error}。请先启动 Rust API 与 PostgreSQL，页面不会用假数据冒充真实内容。
          </div>
        ) : null}

        <section className="ol-hero ol-home-hero">
          <div className="ol-hero-content">
            <div>
              <p className="ol-section-eyebrow">OPENLUOGU / SELF-HOSTED OJ</p>
              <h2>让每一道题，成为下一次进步的起点。</h2>
              <p>
                在线评测、算法社区、比赛训练、课程与帮助中心，运行在你自己的服务器上。
              </p>
              <Link className="ol-button ol-button-secondary" href="/problem/list">
                开始做题
              </Link>
            </div>
            <div className="ol-hero-aside">
              <strong>今日学习面板</strong>
              <span className="ol-muted ol-small">真实数据来自本地 OpenLuogu API</span>
              <div className="ol-hero-stats">
                <div>
                  <span>公开题目</span>
                  <b>{problemItems.length}</b>
                </div>
                <div>
                  <span>比赛</span>
                  <b>{contestItems.length}</b>
                </div>
                <div>
                  <span>讨论</span>
                  <b>{discussionItems.length}</b>
                </div>
                <div>
                  <span>文章</span>
                  <b>{articleItems.length}</b>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="ol-grid ol-grid-main-aside" style={{ marginTop: 20 }}>
          <div>
            <Panel
              title="推荐题目"
              extra={<Link href="/problem/list">查看全部 →</Link>}
            >
              {problemItems.length ? (
                <div className="ol-table-wrap">
                  <table className="ol-table ol-problem-list">
                    <thead>
                      <tr>
                        <th>题号</th>
                        <th>题目名称</th>
                        <th>难度</th>
                        <th>标签</th>
                      </tr>
                    </thead>
                    <tbody>
                      {problemItems.map((problem) => (
                        <tr key={problem.id}>
                          <td>{problem.slug}</td>
                          <td className="ol-problem-title-cell">
                            <a href={`/problem/${encodeURIComponent(problem.slug)}`}>
                              {problem.title}
                            </a>
                          </td>
                          <td>
                            <DifficultyBadge value={problem.difficulty} />
                          </td>
                          <td>
                            <div className="ol-tags">
                              {problem.tags.slice(0, 3).map((tag) => (
                                <span className="ol-tag" key={tag}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="题库为空" description="管理员发布题目后会在这里显示。" />
              )}
            </Panel>

            <div className="ol-grid ol-grid-2">
              <Panel title="社区动态" extra={<a href="/discuss">进入讨论区 →</a>}>
                {discussionItems.length ? (
                  <ul className="ol-list">
                    {discussionItems.slice(0, 6).map((discussion) => (
                      <li key={discussion.id}>
                        <a className="ol-list-title" href={`/discuss/${discussion.id}`}>
                          {discussion.pinned ? "置顶 · " : ""}
                          {discussion.title}
                        </a>
                        <span className="ol-list-meta">
                          {discussion.replyCount} 回复
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="还没有讨论" description="发起第一个话题，邀请同学一起交流。" />
                )}
              </Panel>
              <Panel title="精选文章" extra={<a href="/article">文章广场 →</a>}>
                {articleItems.length ? (
                  articleItems.slice(0, 3).map((article) => (
                    <article className="ol-home-article" key={article.id}>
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
                      </div>
                    </article>
                  ))
                ) : (
                  <EmptyState title="暂无文章" description="有内容发布后会出现在这里。" />
                )}
              </Panel>
            </div>
          </div>

          <aside>
            <Panel title="比赛日程" extra={<a href="/contest/list">赛程 →</a>}>
              {contestItems.length ? (
                contestItems.slice(0, 4).map((contest) => (
                  <div className="ol-contest-card" key={contest.id}>
                    <h3>
                      <a href={`/contest/${encodeURIComponent(contest.slug)}`}>
                        {contest.title}
                      </a>
                    </h3>
                    <div className="ol-row ol-small ol-muted">
                      <span>{contest.kind.toUpperCase()}</span>
                      <span>{formatShortDate(contest.startsAt)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState title="暂无比赛" description="管理员创建赛程后会显示在这里。" />
              )}
            </Panel>
            <Panel title="我的学习">
              <div className="ol-stat-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <StatBlock label="已完成" value="—" note="接入会话后统计" />
                <StatBlock label="训练进度" value="—" note="接入题单后统计" />
              </div>
            </Panel>
            <Panel title="快捷入口">
              <div className="ol-grid" style={{ gap: 10 }}>
                <a href="/class">OpenLuogu 网校</a>
                <a href="/training/list">算法训练题单</a>
                <a href="/help">帮助中心</a>
                <a href="/ticket">提交工单</a>
              </div>
            </Panel>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
