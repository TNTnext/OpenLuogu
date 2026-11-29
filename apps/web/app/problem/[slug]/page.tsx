import {
  AppShell,
  DifficultyBadge,
  EmptyState,
  MarkdownContent,
} from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ProblemDetail } from "@/lib/types";
import { SubmitPanel } from "@/components/SubmitPanel";

export default async function ProblemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ProblemDetail>(`/api/v1/problems/${encodeURIComponent(slug)}`),
  ]);
  const problem = response.data;

  if (!problem) {
    return (
      <AppShell
        active="problems"
        user={user}
        breadcrumb={[{ label: "题目列表", href: "/problem/list" }, { label: slug }]}
      >
        <div className="columba-content-wrap">
          <section className="l-card">
            <EmptyState
              title="题目不存在"
              description={response.error ?? "该题目不存在、尚未公开，或暂时不可用。"}
            />
            <Link className="l-button solid detail-back" href="/problem/list">
              返回题库
            </Link>
          </section>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      active="problems"
      user={user}
      breadcrumb={[
        { label: "题目列表", href: "/problem/list" },
        { label: problem.slug },
      ]}
    >
      <div className="columba-content-wrap problem-detail-page">
        <section className="l-card header-card">
          <div className="problem-title">
            <div>
              <span className="problem-index">{problem.slug}</span>
              <h1>{problem.title}</h1>
            </div>
            <a className="l-button solid" href="#submit">
              提交
            </a>
          </div>
          <div className="problem-stats">
            <div>
              <b>—</b>
              <span>通过</span>
            </div>
            <div>
              <b>{problem.attempted ? "已尝试" : "—"}</b>
              <span>尝试</span>
            </div>
            <div>
              <b>{problem.accepted ? "AC" : "—"}</b>
              <span>我的状态</span>
            </div>
          </div>
          <div className="problem-meta-strip">
            <span>
              时间限制 <strong>{(problem.timeLimitMs / 1000).toFixed(2)}s</strong>
            </span>
            <span>
              内存限制 <strong>{problem.memoryLimitMb.toFixed(2)}MB</strong>
            </span>
            <DifficultyBadge value={problem.difficulty} />
            <span className="problem-provider">提供者 <strong>OpenLuogu</strong></span>
          </div>
        </section>

        <div className="problem-layout">
          <section className="l-card problem problem-statement-card">
            <nav className="ol-tabs problem-tabs" aria-label="题目功能">
              <a className="is-active" href="#statement">
                题目描述
              </a>
              <a href="#submit">提交答案</a>
              <Link href={`/record/list?problem=${encodeURIComponent(problem.slug)}`}>
                提交记录
              </Link>
              <a href="#discussion">题目讨论</a>
            </nav>

            <div id="statement" className="problem-statement">
              <MarkdownContent>{problem.statementMd}</MarkdownContent>

              <h2>输入格式</h2>
              <MarkdownContent>{problem.inputMd}</MarkdownContent>

              <h2>输出格式</h2>
              <MarkdownContent>{problem.outputMd}</MarkdownContent>

              {problem.samples.length ? (
                <>
                  <h2>输入输出样例</h2>
                  <div className="io-samples">
                    {problem.samples.map((sample, index) => (
                      <div className="io-sample" key={`${sample.input}-${index}`}>
                        <div className="sample-column">
                          <div className="sample-title">
                            <span>输入 #{index + 1}</span>
                            <button type="button">复制</button>
                          </div>
                          <pre>{sample.input}</pre>
                          <div className="sample-title">
                            <span>输出 #{index + 1}</span>
                            <button type="button">复制</button>
                          </div>
                          <pre>{sample.output}</pre>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              {problem.hintMd ? (
                <>
                  <h2>说明/提示</h2>
                  <MarkdownContent>{problem.hintMd}</MarkdownContent>
                </>
              ) : (
                <div className="problem-no-hint">
                  本题暂无额外提示。请先尝试独立完成，再前往讨论区交流思路。
                </div>
              )}
            </div>

            <section id="submit" className="submit-section">
              <div className="submit-section-title">
                <h2>提交答案</h2>
                <span>代码将在隔离的 Linux 判题环境中运行</span>
              </div>
              <SubmitPanel slug={problem.slug} loggedIn={Boolean(user)} />
            </section>

            <section id="discussion" className="problem-discussion-strip">
              <div>
                <h2>相关讨论</h2>
                <p>交流思路时请避免直接发布完整题解。</p>
              </div>
              <Link className="l-button quiet" href="/discuss">
                进入讨论版
              </Link>
            </section>
          </section>

          <aside className="problem-sidebar">
            <section className="l-card">
              <h2 className="l-card-title">题目信息</h2>
              <dl className="problem-info-list">
                <div>
                  <dt>题目编号</dt>
                  <dd>{problem.slug}</dd>
                </div>
                <div>
                  <dt>提供者</dt>
                  <dd>OpenLuogu</dd>
                </div>
                <div>
                  <dt>难度</dt>
                  <dd>
                    <DifficultyBadge value={problem.difficulty} />
                  </dd>
                </div>
                <div>
                  <dt>历史分数</dt>
                  <dd>{problem.accepted ? "100" : "暂无"}</dd>
                </div>
              </dl>
              <div className="sidebar-actions">
                <a href="#submit">提交记录</a>
                <a href="#discussion">查看题解</a>
                <Link href="/ticket">题目反馈</Link>
              </div>
            </section>

            <section className="l-card">
              <h2 className="l-card-title">标签</h2>
              <div className="ol-tags problem-tags">
                {problem.tags.length ? (
                  problem.tags.map((tag) => (
                    <Link className="ol-tag" href={`/problem/list?tag=${tag}`} key={tag}>
                      {tag}
                    </Link>
                  ))
                ) : (
                  <span className="ol-tag">暂无标签</span>
                )}
              </div>
            </section>

            <section className="l-card">
              <h2 className="l-card-title">评测环境</h2>
              <p className="sidebar-note">
                多语言编译与运行环境固定版本。用户代码默认禁网、独立临时目录，并限制
                CPU、内存、进程数、文件与输出大小。
              </p>
            </section>

            <section className="l-card">
              <h2 className="l-card-title">推荐题目</h2>
              <Link className="recommend-link" href="/problem/list">
                查看同难度题目 →
              </Link>
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
