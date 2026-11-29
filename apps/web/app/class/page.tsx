import { AppShell, DifficultyBadge, EmptyState } from "@openluogu/ui";
import Link from "next/link";
import { getCurrentUser, safeApiRequest } from "@/lib/api";
import type { Course, ListResponse } from "@/lib/types";

export const metadata = { title: "OpenLuogu 网校" };

const accessLabels: Record<string, string> = {
  free: "免费学习",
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
    <AppShell
      active="course"
      user={user}
      title="OpenLuogu 网校"
      breadcrumb={[{ label: "OpenLuogu 网校" }]}
    >
      <div className="columba-content-wrap class-page">
        <section className="class-top l-card">
          <div className="class-brand">
            <span className="class-brand-mark">OL</span>
            <div>
              <b>OpenLuogu 网校</b>
              <small>系统学习 · 即时练习 · 持续反馈</small>
            </div>
          </div>
          <nav>
            <a className="active" href="#courses">选课</a>
            <a href="#learning">学习中心</a>
            <a href="#orders">历史订单</a>
          </nav>
          <Link className="l-button quiet" href="/help">
            报名帮助
          </Link>
        </section>

        <section className="class-welcome l-card">
          <div>
            <span>LEARNING CENTER</span>
            <h1>学习中心</h1>
            <p>
              已报名课程可在学习中心查看。历史订单、学习进度与课程权益均由服务端统一记录。
            </p>
          </div>
          <div className="class-user-summary">
            <span>{user?.displayName || user?.handle || "访客"}</span>
            <small>{user ? `UID · ${user.id.slice(0, 8)}` : "登录后查看个人课程"}</small>
            {user ? (
              <Link href="/record/list">查看学习记录</Link>
            ) : (
              <Link href="/login">登录网校</Link>
            )}
          </div>
        </section>

        <section className="class-filter l-card">
          <h2>筛选课程</h2>
          <nav>
            <a className="active" href="#courses">全部</a>
            <a href="#intro">编程入门</a>
            <a href="#basic">算法基础</a>
            <a href="#advanced">算法进阶</a>
            <a href="#selection">冲刺省选</a>
            <a href="#topic">专题 / 月赛</a>
          </nav>
        </section>

        {response.error ? (
          <div className="ol-notice ol-notice-error">{response.error}</div>
        ) : null}

        {items.length ? (
          <div className="class-course-grid" id="courses">
            {items.map((course, index) => (
              <article className="l-card class-course-card" key={course.id}>
                <div className={`class-course-cover cover-tone-${(index % 4) + 1}`}>
                  <span>{course.lessonCount} 课时</span>
                  <b>{course.title}</b>
                  <small>{course.teacherName}</small>
                </div>
                <div className="class-course-body">
                  <div className="class-course-badges">
                    <span>{accessLabels[course.accessMode] ?? course.accessMode}</span>
                    <span>随时可学</span>
                  </div>
                  <h2>
                    <Link href={`/class/${encodeURIComponent(course.slug)}`}>
                      {course.title}
                    </Link>
                  </h2>
                  <p>{course.summary}</p>
                  <dl>
                    <div>
                      <dt>内容</dt>
                      <dd>{course.summary}</dd>
                    </div>
                    <div>
                      <dt>课时</dt>
                      <dd>{course.lessonCount} 课，含练习与阶段评测</dd>
                    </div>
                    <div>
                      <dt>难度</dt>
                      <dd><DifficultyBadge value={course.difficulty} /></dd>
                    </div>
                  </dl>
                  <Link
                    className="l-button solid class-course-action"
                    href={`/class/${encodeURIComponent(course.slug)}`}
                  >
                    了解详情
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <section className="l-card">
            <EmptyState
              title="暂无课程"
              description="课程创建后会出现在网校目录中。支付未配置时仍可正常运行免费课程。"
            />
          </section>
        )}

        <section className="class-bottom-card l-card">
          <div>
            <h2>学习体系</h2>
            <p>语言入门 → 算法基础 → 专题训练 → 竞赛冲刺</p>
          </div>
          <div>
            <h2>需要帮助？</h2>
            <Link href="/help">用户协议</Link>
            <Link href="/help">售后政策</Link>
            <Link href="/ticket">客服中心</Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
