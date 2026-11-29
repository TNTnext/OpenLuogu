import { AppShell, DifficultyBadge, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ListResponse, Training } from "@/lib/types";

export const metadata = { title: "训练题单" };

export default async function TrainingListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const query = await searchParams;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Training>>("/api/v1/trainings"),
  ]);
  const allItems = response.data?.items ?? [];
  const items = query.q
    ? allItems.filter((training) =>
        training.title.toLowerCase().includes(query.q!.toLowerCase()),
      )
    : allItems;

  return (
    <AppShell
      active="training"
      user={user}
      title="训练题单"
      breadcrumb={[{ label: "训练题单" }]}
    >
      <div className="columba-content-wrap training-page">
        <section className="training-hero l-card">
          <div>
            <span>OPENLUOGU TRAINING</span>
            <h1>从一道题到一条完整的成长路径</h1>
            <p>按主题组织练习、记录进度，并为每个阶段设置清晰目标。</p>
          </div>
          <form action="/training/list">
            <input
              aria-label="搜索训练题单"
              name="q"
              defaultValue={query.q ?? ""}
              placeholder="搜索题单"
            />
            <button className="l-button solid" type="submit">
              搜索
            </button>
          </form>
        </section>

        <div className="training-board-header">
          <nav>
            <a className="active" href="#official">官方题单</a>
            <a href="#team">团队题单</a>
            <a href="#mine">我的收藏</a>
          </nav>
          <span>共 {items.length} 个公开题单</span>
        </div>

        {response.error ? (
          <div className="ol-notice ol-notice-error">{response.error}</div>
        ) : null}

        {items.length ? (
          <div className="training-card-grid" id="official">
            {items.map((training, index) => (
              <article className="l-card training-card" key={training.id}>
                <div className={`training-cover training-tone-${(index % 5) + 1}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <b>{training.title}</b>
                </div>
                <div className="training-card-body">
                  <div className="training-card-title">
                    <h2>
                      <Link href={`/training/${encodeURIComponent(training.slug)}`}>
                        {training.title}
                      </Link>
                    </h2>
                    <DifficultyBadge value={training.difficulty} />
                  </div>
                  <p>{training.description}</p>
                  <div className="training-progress-row">
                    <div className="training-progress">
                      <span
                        style={{
                          width: `${Math.max(0, Math.min(100, training.progressPercent))}%`,
                        }}
                      />
                    </div>
                    <small>{training.progressPercent}%</small>
                  </div>
                  <div className="training-card-footer">
                    <span>{training.problemCount} 道题目</span>
                    <Link href={`/training/${encodeURIComponent(training.slug)}`}>
                      进入训练 →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <section className="l-card">
            <EmptyState
              title="暂无训练题单"
              description="公开题单会显示在这里；创建后可按主题组织题目。"
            />
          </section>
        )}
      </div>
    </AppShell>
  );
}
