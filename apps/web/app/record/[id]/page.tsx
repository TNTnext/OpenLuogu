import { AppShell, EmptyState, Panel, StatusBadge } from "@openluogu/ui";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { SubmissionDetail } from "@/lib/types";

export const metadata = { title: "评测详情" };

export default async function SubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<SubmissionDetail>(`/api/v1/submissions/${encodeURIComponent(id)}`),
  ]);
  const submission = response.data;

  return (
    <AppShell active="records" user={user} title="评测详情">
      <div className="ol-layout">
        {!submission ? (
          <Panel>
            <EmptyState title="记录不可用" description={response.error ?? "提交记录不存在。"} />
          </Panel>
        ) : (
          <div className="ol-grid ol-grid-main-aside">
            <div>
              <Panel title={`${submission.problemSlug} ${submission.problemTitle}`}>
                <div className="ol-row ol-wrap ol-spread">
                  <StatusBadge status={submission.status} />
                  <strong>{submission.score} 分</strong>
                  <span className="ol-muted">{submission.language}</span>
                  <span className="ol-muted">{formatDateTime(submission.createdAt)}</span>
                </div>
                {submission.compileOutput ? (
                  <div className="ol-submit-result">
                    <h3>编译器输出</h3>
                    <pre className="ol-log">{submission.compileOutput}</pre>
                  </div>
                ) : null}
                {submission.sourceCode ? (
                  <div className="ol-submit-result">
                    <h3>源代码</h3>
                    <pre className="ol-log">{submission.sourceCode}</pre>
                  </div>
                ) : null}
              </Panel>
              <Panel title="测试点">
                {submission.cases.length ? (
                  <div className="ol-table-wrap">
                    <table className="ol-table">
                      <thead>
                        <tr>
                          <th>测试点</th>
                          <th>状态</th>
                          <th>时间</th>
                          <th>内存</th>
                          <th>得分</th>
                          <th>输出摘要</th>
                        </tr>
                      </thead>
                      <tbody>
                        {submission.cases.map((testCase) => (
                          <tr key={testCase.ordinal}>
                            <td>#{testCase.ordinal}</td>
                            <td>
                              <StatusBadge status={testCase.status} />
                            </td>
                            <td>{testCase.timeMs} ms</td>
                            <td>{testCase.memoryKb} KiB</td>
                            <td>{testCase.points}</td>
                            <td className="ol-muted">{testCase.outputExcerpt || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState title="等待评测" description="测试点结果会在 worker 完成后写入。" />
                )}
              </Panel>
            </div>
            <aside>
              <Panel title="评测信息">
                <ul className="ol-list">
                  <li>
                    <span className="ol-list-title">评测 ID</span>
                    <code>{submission.id}</code>
                  </li>
                  <li>
                    <span className="ol-list-title">完成时间</span>
                    <span>{submission.finishedAt ? formatDateTime(submission.finishedAt) : "—"}</span>
                  </li>
                  <li>
                    <span className="ol-list-title">语言</span>
                    <span>{submission.language}</span>
                  </li>
                </ul>
              </Panel>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  );
}
