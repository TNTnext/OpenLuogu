import { AppShell, EmptyState, MarkdownContent } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ContestDetail } from "@/lib/types";

export default async function ContestDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ContestDetail>(`/api/v1/contests/${encodeURIComponent(slug)}`),
  ]);
  const contest = response.data;

  return (
    <AppShell
      active="contest"
      user={user}
      breadcrumb={[
        { label: "比赛列表", href: "/contest/list" },
        { label: contest?.title ?? slug },
      ]}
    >
      <div className="columba-content-wrap detail-page contest-detail-page">
        {!contest ? (
          <section className="l-card">
            <EmptyState title="比赛不可用" description={response.error ?? "比赛不存在。"} />
          </section>
        ) : (
          <>
            <section className={`l-card contest-detail-hero ${contest.status}`}>
              <div className="contest-detail-copy">
                <div className="contest-badges">
                  <span>{contest.kind.toUpperCase()}</span>
                  <span>{contest.status}</span>
                </div>
                <h1>{contest.title}</h1>
                <p>{formatDateTime(contest.startsAt)} 至 {formatDateTime(contest.endsAt)}</p>
              </div>
              <div className="contest-detail-actions">
                <button className="l-button solid" type="button">报名参赛</button>
                <Link className="l-button quiet" href="/contest/list">返回赛程</Link>
              </div>
            </section>
            <div className="layout">
              <div className="main">
                <section className="l-card contest-description-card">
                  <nav className="ol-tabs">
                    <a className="is-active" href="#about">比赛说明</a>
                    <a href="#problems">题目</a>
                    <a href="#ranking">排行榜</a>
                    <a href="#discussion">答疑</a>
                  </nav>
                  <h2 id="about">比赛说明</h2>
                  <div className="detail-markdown">
                    <MarkdownContent>{contest.descriptionMd}</MarkdownContent>
                  </div>
                  <section id="problems" className="contest-empty-panel">
                    <h2>比赛题目</h2>
                    <p>题目将在比赛开始后按赛制公开；封榜期间的提交仍会进入评测队列。</p>
                  </section>
                </section>
              </div>
              <aside className="sidebar-container">
                <section className="l-card detail-side-card">
                  <h2 className="l-card-title">赛事信息</h2>
                  <dl>
                    <div><dt>赛制</dt><dd>{contest.kind.toUpperCase()}</dd></div>
                    <div><dt>状态</dt><dd>{contest.status}</dd></div>
                    <div><dt>参赛</dt><dd>{contest.participantCount} 人</dd></div>
                  </dl>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
