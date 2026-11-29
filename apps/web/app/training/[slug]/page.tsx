import { AppShell, DifficultyBadge, EmptyState, MarkdownContent } from "@openluogu/ui";
import Link from "next/link";
import type { CSSProperties } from "react";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { TrainingDetail } from "@/lib/types";

export default async function TrainingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<TrainingDetail>(`/api/v1/trainings/${encodeURIComponent(slug)}`),
  ]);
  const training = response.data;

  return (
    <AppShell
      active="training"
      user={user}
      breadcrumb={[
        { label: "训练题单", href: "/training/list" },
        { label: training?.title ?? slug },
      ]}
    >
      <div className="columba-content-wrap detail-page training-detail-page">
        {!training ? (
          <section className="l-card">
            <EmptyState title="题单不可用" description={response.error ?? "训练题单不存在。"} />
          </section>
        ) : (
          <>
            <section className="l-card training-detail-hero">
              <div>
                <span>TRAINING SET</span>
                <h1>{training.title}</h1>
                <div className="training-detail-badges">
                  <DifficultyBadge value={training.difficulty} />
                  <b>{training.problemCount} 道题目</b>
                </div>
              </div>
              <div
                className="training-ring"
                style={
                  {
                    "--progress": `${training.progressPercent * 3.6}deg`,
                  } as CSSProperties
                }
              >
                <span>{training.progressPercent}%</span>
                <small>完成度</small>
              </div>
            </section>
            <div className="layout">
              <div className="main">
                <section className="l-card training-description-card">
                  <h2>题单介绍</h2>
                  <MarkdownContent>{training.description}</MarkdownContent>
                  <div className="training-problem-placeholder">
                    <h2>题目列表</h2>
                    <p>题单中的题目将按训练顺序呈现，并保存每道题的独立进度。</p>
                    <Link className="l-button solid" href="/problem/list">开始练习</Link>
                  </div>
                </section>
              </div>
              <aside className="sidebar-container">
                <section className="l-card detail-side-card">
                  <h2 className="l-card-title">训练信息</h2>
                  <dl>
                    <div><dt>题目数</dt><dd>{training.problemCount}</dd></div>
                    <div><dt>进度</dt><dd>{training.progressPercent}%</dd></div>
                  </dl>
                  <Link href="/training/list">返回所有题单 →</Link>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
