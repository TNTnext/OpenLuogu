import { AppShell, DifficultyBadge, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type {
  ListResponse,
  ProblemSummary,
  Training,
} from "@/lib/types";

export const metadata = { title: "OpenLuogu 有题" };

export default async function TiPage() {
  const [user, problems, trainings] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<ProblemSummary>>("/api/v1/problems?limit=8"),
    safeApiRequest<ListResponse<Training>>("/api/v1/trainings"),
  ]);
  const problemItems = problems.data?.items ?? [];
  const trainingItems = trainings.data?.items ?? [];

  return (
    <AppShell
      active="training"
      user={user}
      title="OpenLuogu 有题"
      breadcrumb={[{ label: "OpenLuogu 有题" }]}
    >
      <div className="columba-content-wrap ti-page">
        <section className="l-card ti-hero">
          <div>
            <span className="ti-kicker">OPENLUOGU PRACTICE</span>
            <h1>OpenLuogu 有题</h1>
            <p>
              按目标、难度与知识点组织练习。每一道题都能直接进入 OJ 题库，
              每一套题单都对应清晰的学习路径。
            </p>
            <div className="ti-hero-actions">
              <Link className="l-button solid" href="/problem/list">
                浏览全部题目
              </Link>
              <Link className="l-button quiet" href="/training/list">
                查看训练题单
              </Link>
            </div>
          </div>
          <div className="ti-hero-panel" aria-label="练习概览">
            <span>当前可用</span>
            <strong>{problemItems.length}</strong>
            <small>公开题目</small>
            <span>训练路径</span>
            <strong>{trainingItems.length}</strong>
            <small>套题单</small>
          </div>
        </section>

        <nav className="ti-tabs" aria-label="有题导航">
          <a className="active" href="#recommended">推荐练习</a>
          <a href="#paths">专项训练</a>
          <Link href="/problem/list">全部题目</Link>
        </nav>

        <section className="l-card ti-section" id="recommended">
          <div className="home-section-title">
            <h2>推荐练习</h2>
            <Link href="/problem/list">查看更多 →</Link>
          </div>
          {problemItems.length ? (
            <div className="ti-problem-grid">
              {problemItems.map((problem) => (
                <article key={problem.id}>
                  <div className="ti-problem-head">
                    <span>{problem.slug}</span>
                    <DifficultyBadge value={problem.difficulty} />
                  </div>
                  <h3>
                    <Link href={`/problem/${encodeURIComponent(problem.slug)}`}>
                      {problem.title}
                    </Link>
                  </h3>
                  <div className="ol-tags">
                    {problem.tags.map((tag) => (
                      <span className="ol-tag" key={tag}>{tag}</span>
                    ))}
                  </div>
                  <Link className="ti-problem-link" href={`/problem/${encodeURIComponent(problem.slug)}`}>
                    开始练习 →
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无推荐题目" description="管理员发布题目后会显示在这里。" />
          )}
        </section>

        <section className="l-card ti-section" id="paths">
          <div className="home-section-title">
            <h2>专项训练</h2>
            <Link href="/training/list">全部题单 →</Link>
          </div>
          {trainingItems.length ? (
            <div className="ti-path-grid">
              {trainingItems.map((training, index) => (
                <Link href={`/training/${encodeURIComponent(training.slug)}`} key={training.id}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{training.title}</h3>
                    <p>{training.description}</p>
                    <small>{training.problemCount} 道题 · 完成度 {training.progressPercent}%</small>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无训练题单" description="训练课程发布后会显示在这里。" />
          )}
        </section>
      </div>
    </AppShell>
  );
}
