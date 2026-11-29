import { AppShell, EmptyState, Panel } from "@openluogu/ui";
import { formatDateTime, getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Discussion, ListResponse } from "@/lib/types";

export const metadata = { title: "讨论区" };

export default async function DiscussionPage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Discussion>>("/api/v1/discussions"),
  ]);
  const items = response.data?.items ?? [];
  return (
    <AppShell active="discuss" user={user} title="讨论区">
      <div className="ol-layout">
        <div className="ol-grid ol-grid-main-aside">
          <Panel
            title="最新讨论"
            extra={<span className="ol-muted">按发布时间排序</span>}
          >
            {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
            {items.length ? (
              <div className="ol-table-wrap">
                <table className="ol-table">
                  <thead>
                    <tr>
                      <th>主题</th>
                      <th>分类</th>
                      <th>回复</th>
                      <th>浏览</th>
                      <th>发布时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((discussion) => (
                      <tr key={discussion.id}>
                        <td>
                          {discussion.pinned ? <strong>[置顶] </strong> : null}
                          <a href={`/discuss/${discussion.id}`}>{discussion.title}</a>
                        </td>
                        <td>{discussion.category}</td>
                        <td>{discussion.replyCount}</td>
                        <td>{discussion.viewCount}</td>
                        <td className="ol-muted">{formatDateTime(discussion.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="暂无讨论" description="登录后发起话题，内容会写入真实数据库。" />
            )}
          </Panel>
          <aside>
            <Panel title="板块">
              <ul className="ol-list">
                <li><a href="/discuss">全部</a></li>
                <li><a href="/discuss?category=学习交流">学习交流</a></li>
                <li><a href="/discuss?category=题目求助">题目求助</a></li>
                <li><a href="/discuss?category=公告">公告</a></li>
              </ul>
            </Panel>
            <Panel title="社区守则">
              <p className="ol-small ol-muted">
                讨论要围绕题目、学习与社区建设。内容会经过审核，违规内容可被隐藏、删除或恢复。
              </p>
            </Panel>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
