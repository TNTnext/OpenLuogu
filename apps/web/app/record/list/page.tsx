import { AppShell, EmptyState, Panel, StatusBadge } from "@openluogu/ui";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ListResponse, Submission } from "@/lib/types";

export const metadata = { title: "评测记录" };

export default async function RecordListPage({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string; user?: string }>;
}) {
  const query = await searchParams;
  const params = new URLSearchParams({ limit: "50" });
  if (query.problem) params.set("problem", query.problem);
  if (query.user) params.set("user", query.user);
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Submission>>(`/api/v1/submissions?${params}`),
  ]);
  const items = response.data?.items ?? [];

  return (
    <AppShell active="records" user={user} title="评测记录">
      <div className="ol-layout">
        <Panel
          extra={
            <form className="ol-row" action="/record/list">
              <label className="ol-field">
                <input
                  name="problem"
                  placeholder="题号"
                  defaultValue={query.problem ?? ""}
                  aria-label="按题号筛选"
                />
              </label>
              <button className="ol-button ol-button-primary" type="submit">
                筛选
              </button>
            </form>
          }
        >
          {response.error ? (
            <div className="ol-notice ol-notice-error">{response.error}</div>
          ) : null}
          {items.length ? (
            <div className="ol-table-wrap">
              <table className="ol-table">
                <thead>
                  <tr>
                    <th>状态</th>
                    <th>题目</th>
                    <th>语言</th>
                    <th>分数</th>
                    <th>提交时间</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((submission) => (
                    <tr key={submission.id}>
                      <td>
                        <StatusBadge status={submission.status} />
                      </td>
                      <td>
                        <a href={`/record/${submission.id}`}>{submission.problemTitle}</a>
                        <span className="ol-muted ol-small"> · {submission.problemSlug}</span>
                      </td>
                      <td>{submission.language}</td>
                      <td>{submission.score}</td>
                      <td className="ol-muted">{formatDateTime(submission.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="暂无评测记录"
              description="登录后提交代码，评测结果会写入真实数据库并显示在这里。"
            />
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
