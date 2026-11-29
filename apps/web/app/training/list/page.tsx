import { AppShell, DifficultyBadge, EmptyState, Panel } from "@openluogu/ui";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { ListResponse, Training } from "@/lib/types";

export const metadata = { title: "训练题单" };

export default async function TrainingListPage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Training>>("/api/v1/trainings"),
  ]);
  const items = response.data?.items ?? [];
  return (
    <AppShell active="training" user={user} title="训练题单">
      <div className="ol-layout">
        {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
        {items.length ? (
          <div className="ol-grid ol-grid-2">
            {items.map((training) => (
              <Panel key={training.id} title={training.title}>
                <p className="ol-muted">{training.description}</p>
                <div className="ol-row ol-spread">
                  <DifficultyBadge value={training.difficulty} />
                  <span className="ol-small ol-muted">{training.problemCount} 题</span>
                </div>
                <div
                  style={{
                    height: 8,
                    marginTop: 14,
                    background: "#eee",
                  }}
                  aria-label={`学习进度 ${training.progressPercent}%`}
                >
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, training.progressPercent))}%`,
                      height: "100%",
                      background: "var(--ol-green)",
                    }}
                  />
                </div>
              </Panel>
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState title="暂无训练题单" description="公开题单会显示在这里。" />
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
