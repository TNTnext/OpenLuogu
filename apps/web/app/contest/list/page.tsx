import { AppShell, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Contest, ListResponse } from "@/lib/types";

export const metadata = { title: "比赛列表" };

const statusLabels: Record<string, string> = {
  upcoming: "即将开始",
  running: "进行中",
  ended: "已结束",
};

export default async function ContestListPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; status?: string; q?: string }>;
}) {
  const query = await searchParams;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Contest>>("/api/v1/contests"),
  ]);
  const allItems = response.data?.items ?? [];
  const items = allItems.filter((contest) => {
    if (query.kind && contest.kind !== query.kind) return false;
    if (query.status && contest.status !== query.status) return false;
    if (query.q && !contest.title.toLowerCase().includes(query.q.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <AppShell
      active="contest"
      user={user}
      title="比赛列表"
      breadcrumb={[{ label: "比赛列表" }]}
    >
      <div className="columba-content-wrap contest-page">
        {response.error ? (
          <div className="ol-notice ol-notice-error">{response.error}</div>
        ) : null}

        <section className="l-card contest-filter-card">
          <form action="/contest/list" className="contest-filter-form">
            <div className="contest-filter-row">
              <b>比赛赛制</b>
              <label>
                <input name="kind" type="radio" value="" defaultChecked={!query.kind} />
                全部
              </label>
              <label>
                <input
                  name="kind"
                  type="radio"
                  value="oi"
                  defaultChecked={query.kind === "oi"}
                />
                OI
              </label>
              <label>
                <input
                  name="kind"
                  type="radio"
                  value="acm"
                  defaultChecked={query.kind === "acm"}
                />
                ACM
              </label>
            </div>
            <div className="contest-filter-row">
              <b>比赛状态</b>
              <label>
                <input
                  name="status"
                  type="radio"
                  value=""
                  defaultChecked={!query.status}
                />
                全部
              </label>
              <label>
                <input
                  name="status"
                  type="radio"
                  value="upcoming"
                  defaultChecked={query.status === "upcoming"}
                />
                即将开始
              </label>
              <label>
                <input
                  name="status"
                  type="radio"
                  value="running"
                  defaultChecked={query.status === "running"}
                />
                进行中
              </label>
              <label>
                <input
                  name="status"
                  type="radio"
                  value="ended"
                  defaultChecked={query.status === "ended"}
                />
                已结束
              </label>
            </div>
            <div className="contest-search-row">
              <input
                aria-label="搜索比赛"
                name="q"
                defaultValue={query.q ?? ""}
                placeholder="搜索比赛"
              />
              <button className="l-button solid" type="submit">
                搜索
              </button>
            </div>
          </form>
        </section>

        <section className="l-card contest-list-card">
          <div className="list-summary">
            共 <strong>{items.length}</strong> 条结果
          </div>
          {items.length ? (
            <div className="contest-cards">
              {items.map((contest) => (
                <article className="contest-row" key={contest.id}>
                  <div className={`contest-kind-stripe ${contest.kind}`} />
                  <div className="contest-main">
                    <h2>
                      <Link href={`/contest/${encodeURIComponent(contest.slug)}`}>
                        {contest.title}
                      </Link>
                    </h2>
                    <div className="contest-badges">
                      <span>{contest.kind.toUpperCase()}</span>
                      <span className={`contest-state ${contest.status}`}>
                        {statusLabels[contest.status] ?? contest.status}
                      </span>
                    </div>
                  </div>
                  <div className="contest-time">
                    <span>{formatDateTime(contest.startsAt)}</span>
                    <span>至 {formatDateTime(contest.endsAt)}</span>
                  </div>
                  <div className="contest-owner">
                    <span>OpenLuogu</span>
                    <small>{contest.participantCount} 人参与</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="暂无匹配比赛"
              description="调整赛制、状态或搜索词后再试；新赛事由管理员创建。"
            />
          )}
        </section>
      </div>
    </AppShell>
  );
}
