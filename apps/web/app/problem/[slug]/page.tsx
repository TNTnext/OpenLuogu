import {
  AppShell,
  DifficultyBadge,
  MarkdownContent,
  Panel,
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
      <AppShell active="problems" user={user}>
        <div className="ol-layout">
          <Panel title="题目不存在">
            <p className="ol-muted">该题目不存在、尚未公开，或 API 暂时不可用。</p>
            <Link className="ol-button ol-button-primary" href="/problem/list">
              返回题库
            </Link>
          </Panel>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell active="problems" user={user}>
      <div className="ol-layout">
        <div className="ol-problem-head">
          <div>
            <div className="ol-row ol-small ol-muted">
              <Link href="/problem/list">题库</Link>
              <span>/</span>
              <span>{problem.slug}</span>
            </div>
            <h1>{problem.title}</h1>
          </div>
          <div className="ol-row">
            <DifficultyBadge value={problem.difficulty} />
            {problem.accepted ? <span className="ol-status ol-status-accepted">已通过</span> : null}
          </div>
        </div>
        <div className="ol-tabs" style={{ marginBottom: 20 }}>
          <a className="is-active" href="#statement">
            题目
          </a>
          <a href="#submit">提交</a>
          <a href={`/record/list?problem=${encodeURIComponent(problem.slug)}`}>评测记录</a>
          <a href="#solution">题解</a>
        </div>
        <div className="ol-grid ol-grid-main-aside">
          <div>
            <Panel title={`${problem.slug} ${problem.title}`} className="ol-problem-statement">
              <div id="statement">
                <MarkdownContent>{problem.statementMd}</MarkdownContent>
                <h2>输入格式</h2>
                <MarkdownContent>{problem.inputMd}</MarkdownContent>
                <h2>输出格式</h2>
                <MarkdownContent>{problem.outputMd}</MarkdownContent>
                {problem.samples.length ? (
                  <>
                    <h2>样例</h2>
                    <div className="ol-samples">
                      {problem.samples.map((sample, index) => (
                        <div className="ol-sample" key={`${sample.input}-${index}`}>
                          <h3>
                            输入 #{index + 1}
                          </h3>
                          <pre>{sample.input}</pre>
                          <h3>
                            输出 #{index + 1}
                          </h3>
                          <pre>{sample.output}</pre>
                          {sample.explanationMd ? (
                            <MarkdownContent>{sample.explanationMd}</MarkdownContent>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
                {problem.hintMd ? (
                  <>
                    <h2>提示</h2>
                    <MarkdownContent>{problem.hintMd}</MarkdownContent>
                  </>
                ) : null}
              </div>
            </Panel>
            <Panel title="提交代码">
              <div id="submit">
                <SubmitPanel slug={problem.slug} loggedIn={Boolean(user)} />
              </div>
            </Panel>
          </div>
          <aside>
            <Panel title="题目信息">
              <ul className="ol-list">
                <li>
                  <span className="ol-list-title">时间限制</span>
                  <span>{problem.timeLimitMs} ms</span>
                </li>
                <li>
                  <span className="ol-list-title">内存限制</span>
                  <span>{problem.memoryLimitMb} MiB</span>
                </li>
                <li>
                  <span className="ol-list-title">难度</span>
                  <DifficultyBadge value={problem.difficulty} />
                </li>
                <li>
                  <span className="ol-list-title">标签</span>
                  <div className="ol-tags">
                    {problem.tags.map((tag) => (
                      <span className="ol-tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </li>
              </ul>
            </Panel>
            <Panel title="评测说明">
              <p className="ol-small ol-muted">
                代码在原生 Linux 沙箱中执行，禁止网络访问，并限制 CPU、内存、进程数和输出大小。
              </p>
            </Panel>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
