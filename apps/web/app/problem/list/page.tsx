import { AppShell, DifficultyBadge, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ListResponse, ProblemSummary } from "@/lib/types";

export const metadata = { title: "题目列表" };

const difficultyLabels = [
  "入门",
  "普及−",
  "普及/提高−",
  "普及+/提高",
  "提高+/省选−",
  "省选/NOI−",
  "NOI/NOI+",
];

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
  const selectedDifficulty = query.difficulty
    ? difficultyLabels[Number(query.difficulty) - 1]
    : null;

  return (
    <AppShell
      active="problems"
      user={user}
      title="题目列表"
      breadcrumb={[{ label: "题目列表" }]}
    >
      <div className="columba-content-wrap problem-list-page">
        <section className="l-card">
          <div className="problem-set-tabs" aria-label="题库分类">
            <button className="active" type="button">
              本站题库
            </button>
            <button type="button">入门与面试</button>
            <button type="button">公开赛题目</button>
          </div>

          <form action="/problem/list" className="filter-section problem-filter">
            <div className="filter-item grow">
              <label htmlFor="problem-search">关键词</label>
              <input
                id="problem-search"
                name="q"
                defaultValue={query.q ?? ""}
                placeholder="搜索题号或题目名称"
              />
            </div>
            <div className="filter-item">
              <label htmlFor="problem-difficulty">题目难度</label>
              <select
                id="problem-difficulty"
                name="difficulty"
                defaultValue={query.difficulty ?? ""}
              >
                <option value="">全部难度</option>
                {difficultyLabels.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-item">
              <label htmlFor="problem-algorithm">算法</label>
              <select id="problem-algorithm" name="tag" defaultValue="">
                <option value="">全部算法</option>
                <option value="模拟">模拟</option>
                <option value="动态规划">动态规划</option>
                <option value="图论">图论</option>
                <option value="字符串">字符串</option>
              </select>
            </div>
            <div className="problem-filter-actions">
              <Link className="l-button quiet" href="/problem/list">
                重置
              </Link>
              <button className="l-button solid" type="submit">
                搜索
              </button>
            </div>
          </form>

          <div className="selected-filters">
            <span>已选择</span>
            {query.q ? <b>{query.q}</b> : null}
            {selectedDifficulty ? <b>{selectedDifficulty}</b> : null}
            {!query.q && !selectedDifficulty ? (
              <em>暂无，可在上方进行多维度筛选</em>
            ) : (
              <Link href="/problem/list">清除筛选</Link>
            )}
          </div>

          {response.error ? (
            <div className="ol-notice ol-notice-error">{response.error}</div>
          ) : null}

          {items.length ? (
            <>
              <div className="list-summary">
                共计 <strong>{items.length}</strong> 条结果
              </div>
              <div className="ol-table-wrap">
                <table className="list-wrap table problem-table">
                  <colgroup>
                    <col className="col-status" />
                    <col className="col-pid" />
                    <col />
                    <col className="col-tags" />
                    <col className="col-difficulty" />
                    <col className="col-rate" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th aria-label="完成状态" />
                      <th>题号</th>
                      <th>题目名称</th>
                      <th>算法标签</th>
                      <th>难度</th>
                      <th>通过率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((problem) => (
                      <tr key={problem.id}>
                        <td className="status">
                          {problem.acceptanceRate != null && problem.acceptanceRate > 0
                            ? "✓"
                            : ""}
                        </td>
                        <td className="pid">{problem.slug}</td>
                        <td className="title">
                          <Link href={`/problem/${encodeURIComponent(problem.slug)}`}>
                            {problem.title}
                          </Link>
                        </td>
                        <td className="tags">
                          <div className="ol-tags">
                            {problem.tags.slice(0, 3).map((tag) => (
                              <span className="ol-tag" key={tag}>
                                {tag}
                              </span>
                            ))}
                            {problem.tags.length > 3 ? (
                              <span className="tag-more">+{problem.tags.length - 3}</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="difficulty">
                          <DifficultyBadge value={problem.difficulty} />
                        </td>
                        <td className="progress">
                          {problem.acceptanceRate == null ? (
                            <span className="rate-empty">暂无</span>
                          ) : (
                            <>
                              <div className="progress-frame">
                                <span
                                  style={{
                                    width: `${Math.max(
                                      2,
                                      Math.min(100, problem.acceptanceRate * 100),
                                    )}%`,
                                  }}
                                />
                              </div>
                              <small>{Math.round(problem.acceptanceRate * 100)}%</small>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination" aria-label="页码">
                <a className="selected" href="?page=1">
                  1
                </a>
                <span className="page-caption">当前仅展示真实 API 返回的结果</span>
              </div>
            </>
          ) : (
            <EmptyState
              title="没有匹配的题目"
              description="尝试更换关键词或难度筛选条件，或等待管理员发布题目。"
            />
          )}
        </section>
      </div>
    </AppShell>
  );
}
