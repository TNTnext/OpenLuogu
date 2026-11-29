import { AppShell, DifficultyBadge, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { CourseDetail } from "@/lib/types";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [user, response] = await Promise.all([
    getCurrentUser(),
    safeApiRequest<CourseDetail>(`/api/v1/courses/${encodeURIComponent(slug)}`),
  ]);
  const course = response.data;

  return (
    <AppShell
      active="course"
      user={user}
      breadcrumb={[
        { label: "OpenLuogu 网校", href: "/class" },
        { label: course?.title ?? slug },
      ]}
    >
      <div className="columba-content-wrap detail-page class-detail-page">
        {!course ? (
          <section className="l-card">
            <EmptyState title="课程不可用" description={response.error ?? "课程不存在。"} />
          </section>
        ) : (
          <>
            <section className="class-detail-hero">
              <div>
                <span>OPENLUOGU CLASS</span>
                <h1>{course.title}</h1>
                <p>{course.summary}</p>
                <div className="class-detail-meta">
                  <DifficultyBadge value={course.difficulty} />
                  <b>{course.lessonCount} 课时</b>
                  <b>{course.teacherName}</b>
                </div>
              </div>
              <div className="class-buy-card">
                <span>课程权益</span>
                <strong>{course.accessMode === "free" ? "免费" : "按课程配置"}</strong>
                <p>登录后可同步学习进度，订单和权益由服务端校验。</p>
                <Link className="l-button solid" href={user ? "/class" : "/login"}>
                  {user ? "进入学习" : "登录后学习"}
                </Link>
              </div>
            </section>
            <div className="layout">
              <div className="main">
                <section className="l-card class-detail-content">
                  <h2>课程介绍</h2>
                  <p>{course.summary}</p>
                  <h2>课程目录</h2>
                  <ol className="class-lesson-list">
                    {Array.from({ length: Math.max(1, Math.min(course.lessonCount, 8)) }).map(
                      (_, index) => (
                        <li key={index}>
                          <span>{String(index + 1).padStart(2, "0")}</span>
                          <div>
                            <b>第 {index + 1} 课</b>
                            <small>课程内容与练习由课时数据提供</small>
                          </div>
                          <em>{index === 0 ? "可试看" : "学习权限校验"}</em>
                        </li>
                      ),
                    )}
                  </ol>
                </section>
              </div>
              <aside className="sidebar-container">
                <section className="l-card detail-side-card">
                  <h2 className="l-card-title">课程信息</h2>
                  <dl>
                    <div><dt>教师</dt><dd>{course.teacherName}</dd></div>
                    <div><dt>课时</dt><dd>{course.lessonCount}</dd></div>
                    <div><dt>模式</dt><dd>{course.accessMode}</dd></div>
                  </dl>
                  <Link href="/help">报名帮助 →</Link>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
