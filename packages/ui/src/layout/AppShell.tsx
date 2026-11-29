import type { ReactNode } from "react";

export type NavKey =
  | "home"
  | "problems"
  | "training"
  | "contest"
  | "records"
  | "discuss"
  | "article"
  | "course"
  | "help"
  | "ticket"
  | "admin";

type SessionUser = {
  handle: string;
  displayName: string;
  role: string;
};

const primaryNav = [
  ["home", "主页", "/"],
  ["problems", "题库", "/problem/list"],
  ["training", "训练题单", "/training/list"],
  ["contest", "比赛", "/contest/list"],
  ["records", "评测记录", "/record/list"],
  ["discuss", "讨论区", "/discuss"],
  ["article", "文章广场", "/article"],
] as const;

const secondaryNav = [
  ["course", "网校", "/class"],
  ["help", "帮助中心", "/help"],
  ["ticket", "工单/反馈", "/ticket"],
] as const;

const iconPaths: Record<string, ReactNode> = {
  home: <path d="M4 10.2 12 3l8 7.2V21h-6v-6h-4v6H4z" />,
  problems: <path d="M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm2 4h8M7 11h8M7 15h5" />,
  training: <path d="M6 4h12v16H8a2 2 0 0 1-2-2V4Zm3 4h6M9 12h6" />,
  contest: <path d="M5 20V10m5 10V5m5 15v-7m5 7V8" />,
  records: <path d="M4 4h16v16H4zM8 15V9m4 6V7m4 8v-4" />,
  discuss: <path d="M4 5h16v11H9l-5 4V5Z" />,
  article: <path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5" />,
  course: <path d="m3 9 9-5 9 5-9 5-9-5Zm4 3v5c3 2 7 2 10 0v-5" />,
  help: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.2-11a2.3 2.3 0 1 1 3.1 2.1c-.7.3-.9.7-.9 1.4v.5m0 3h.01" />,
  ticket: <path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Z" />,
  admin: <path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" />,
};

function Icon({ name }: { name: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {iconPaths[name]}
    </svg>
  );
}

export function AppShell({
  children,
  active,
  user,
  title,
}: {
  children: ReactNode;
  active: NavKey;
  user?: SessionUser | null;
  title?: string;
}) {
  return (
    <div className="ol-app">
      <header className="ol-topbar">
        <a className="ol-brand" href="/" aria-label="OpenLuogu 首页">
          <span className="ol-brand-mark">O</span>
          <span className="ol-brand-word">OpenLuogu</span>
        </a>
        <div className="ol-subnav">
          <a href="/class">OpenLuogu 网校</a>
          <a href="/problem/list">题库中心</a>
        </div>
        <div className="ol-top-actions">
          <form action="/problem/list" className="ol-search">
            <input name="q" placeholder="输入题号搜索题目" aria-label="搜索题目" />
            <button type="submit" aria-label="搜索">
              <span aria-hidden="true">⌕</span>
            </button>
          </form>
          <a href="/user/notification" aria-label="通知">✉</a>
          {user ? (
            <a className="ol-user-chip" href={`/user/${encodeURIComponent(user.handle)}`}>
              <span>{user.displayName.slice(0, 1).toUpperCase()}</span>
              <b>{user.displayName}</b>
            </a>
          ) : (
            <a className="ol-login-link" href="/login">登录</a>
          )}
        </div>
      </header>

      <aside className="ol-sidebar" aria-label="主导航">
        <nav>
          {primaryNav.map(([key, label, href]) => (
            <a className={active === key ? "is-active" : ""} href={href} key={key} title={label}>
              <Icon name={key} />
              <span>{label}</span>
            </a>
          ))}
          <i />
          {secondaryNav.map(([key, label, href]) => (
            <a className={active === key ? "is-active" : ""} href={href} key={key} title={label}>
              <Icon name={key} />
              <span>{label}</span>
            </a>
          ))}
          {user?.role === "admin" ? (
            <a className={active === "admin" ? "is-active" : ""} href="/admin" title="管理后台">
              <Icon name="admin" />
              <span>管理后台</span>
            </a>
          ) : null}
        </nav>
      </aside>

      <main className="ol-main">
        {title ? (
          <div className="ol-page-title">
            <h1>{title}</h1>
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
