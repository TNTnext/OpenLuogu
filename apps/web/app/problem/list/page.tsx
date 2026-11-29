import {
  AppShell,
  DifficultyBadge,
  EmptyState,
  Panel,
} from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ListResponse, ProblemSummary } from "@/lib/types";

export const metadata = { title: "题库" };

export default async function ProblemListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; difficulty?: string }>;
}) {
  const query = await searchParams;
  const search = new URLSearchParams({ limit: "100" });
  if (query.q) search.set("q", query.q);
  if (query.difficulty) search.set("difficulty", query.difficulty);
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<ProblemSummary>>(
      `/api/v1/problems?${search.toString()}`,
    ),
  ]);
  const items = response.data?.items ?? [];

  return (
    <AppShell active="problems" user={user} title="题库">
      <div className="ol-layout">
        {response.error ? (
          <div className="ol-notice ol-notice-error">{response.error}</div>
        ) : null}
        <Panel>
          <form className="ol-filterbar" action="/problem/list">
            <label className="ol-field">
              <span>关键词</span>
              <input name="q" defaultValue={query.q ?? ""} placeholder="题号或题目名称" />
            </label>
            <label className="ol-field">
              <span>难度</span>
              <select name="difficulty" defaultValue={query.difficulty ?? ""}>
                <option value="">全部难度</option>
                <option value="1">入门</option>
                <option value="2">普及−</option>
                <option value="3">普及/提高−</option>
                <option value="4">普及+/提高</option>
                <option value="5">提高+/省选−</option>
                <option value="6">省选/NOI−</option>
                <option value="7">NOI/NOI+</option>
              </select>
            </label>
            <label className="ol-field">
              <span>排序</span>
              <select defaultValue="difficulty">
                <option value="difficulty">按难度</option>
              </select>
            </label>
            <div className="ol-row" style={{ alignItems: "flex-end" }}>
              <button className="ol-button ol-button-primary" type="submit">
                筛选
              </button>
              <Link className="ol-button ol-button-quiet" href="/problem/list">
                重置
              </Link>
            </div>
          </form>
          {items.length ? (
            <div className="ol-table-wrap">
              <table className="ol-table ol-problem-list">
                <thead>
                  <tr>
                    <th>题号</th>
                    <th>题目名称</th>
                    <th>难度</th>
                    <th>通过率</th>
                    <th>标签</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((problem, index) => (
                    <tr key={problem.id}>
                      <td>
                        <a href={`/problem/${encodeURIComponent(problem.slug)}`}>
                          {problem.slug}
                        </a>
                      </td>
                      <td className="ol-problem-title-cell">
                        <span className="ol-problem-id">#{index + 1}</span>
                        <a href={`/problem/${encodeURIComponent(problem.slug)}`}>
                          {problem.title}
                        </a>
                      </td>
                      <td>
                        <DifficultyBadge value={problem.difficulty} />
                      </td>
                      <td className="ol-muted">
                        {problem.acceptanceRate == null
                          ? "暂无统计"
                          : `${Math.round(problem.acceptanceRate * 100)}%`}
                      </td>
                      <td>
                        <div className="ol-tags">
                          {problem.tags.map((tag) => (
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
            <EmptyState title="没有匹配的题目" description="尝试更换关键词或难度筛选条件。" />
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
