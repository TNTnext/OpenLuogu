import { AppShell, EmptyState, Panel } from "@openluogu/ui";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Contest, ListResponse } from "@/lib/types";

export const metadata = { title: "比赛" };

const labels: Record<string, string> = {
  upcoming: "即将开始",
  running: "进行中",
  ended: "已结束",
};

export default async function ContestListPage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Contest>>("/api/v1/contests"),
  ]);
  const items = response.data?.items ?? [];
  return (
    <AppShell active="contest" user={user} title="比赛">
      <div className="ol-layout">
        <div className="ol-tabs" style={{ marginBottom: 16 }}>
          <a className="is-active" href="/contest/list">
            全部比赛
          </a>
          <a href="/ranking">排行榜</a>
        </div>
        {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
        <Panel>
          {items.length ? (
            <div className="ol-table-wrap">
              <table className="ol-table">
                <thead>
                  <tr>
                    <th>比赛名称</th>
                    <th>赛制</th>
                    <th>状态</th>
                    <th>开始时间</th>
                    <th>参与人数</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((contest) => (
                    <tr key={contest.id}>
                      <td>
                        <a href={`/contest/${encodeURIComponent(contest.slug)}`}>
                          {contest.title}
                        </a>
                      </td>
                      <td>{contest.kind.toUpperCase()}</td>
                      <td>
                        <span className={`ol-status ol-status-${contest.status}`}>
                          {labels[contest.status] ?? contest.status}
                        </span>
                      </td>
                      <td>{formatDateTime(contest.startsAt)}</td>
                      <td>{contest.participantCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="暂无比赛" description="比赛组织者创建赛事后会显示在这里。" />
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
