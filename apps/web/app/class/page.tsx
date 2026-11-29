import { AppShell, DifficultyBadge, EmptyState, Panel } from "@openluogu/ui";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Course, ListResponse } from "@/lib/types";

export const metadata = { title: "OpenLuogu 网校" };

const accessLabels: Record<string, string> = {
  free: "免费",
  login: "登录学习",
  purchase: "购买后学习",
  invite: "邀请制",
};

export default async function CoursePage() {
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<ListResponse<Course>>("/api/v1/courses"),
  ]);
  const items = response.data?.items ?? [];
  return (
    <AppShell active="course" user={user}>
      <div className="ol-layout">
        <section className="ol-hero" style={{ minHeight: 200, marginBottom: 20 }}>
          <div>
            <p className="ol-section-eyebrow" style={{ color: "#cad5e8" }}>
              OPENLUOGU CLASS
            </p>
            <h2>把零散知识，串成一条可执行的学习路径。</h2>
            <p>课程目录、章节、课时与学习进度，全部由你自己的服务管理。</p>
          </div>
        </section>
        {response.error ? <div className="ol-notice ol-notice-error">{response.error}</div> : null}
        {items.length ? (
          <div className="ol-grid ol-grid-2">
            {items.map((course) => (
              <Panel key={course.id} title={course.title}>
                <p className="ol-muted">{course.summary}</p>
                <ul className="ol-list">
                  <li>
                    <span className="ol-list-title">教师</span>
                    <span>{course.teacherName}</span>
                  </li>
                  <li>
                    <span className="ol-list-title">难度</span>
                    <DifficultyBadge value={course.difficulty} />
                  </li>
                  <li>
                    <span className="ol-list-title">课时</span>
                    <span>{course.lessonCount}</span>
                  </li>
                  <li>
                    <span className="ol-list-title">学习权限</span>
                    <span>{accessLabels[course.accessMode] ?? course.accessMode}</span>
                  </li>
                </ul>
              </Panel>
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState title="暂无课程" description="教师创建课程后会显示在这里。" />
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
