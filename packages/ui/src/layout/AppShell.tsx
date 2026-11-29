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
  avatarUrl?: string | null;
};

const primaryNav = [
  ["home", "主页", "/"],
  ["problems", "题库", "/problem/list"],
  ["course", "网校", "/class"],
  ["training", "训练题单", "/training/list"],
  ["contest", "比赛", "/contest/list"],
  ["records", "评测记录", "/record/list"],
] as const;

const communityNav = [
  ["discuss", "讨论区", "/discuss"],
  ["article", "文章广场", "/article"],
] as const;

const moreNav = [
  ["help", "帮助中心", "/help"],
  ["ticket", "工单/反馈", "/ticket"],
] as const;

const iconPaths: Record<string, ReactNode> = {
  home: <path d="M4 10.4 12 3l8 7.4V21h-6v-6h-4v6H4V10.4Z" />,
  problems: <path d="M6 3.5h10.5A2.5 2.5 0 0 1 19 6v14.5H7.5A2.5 2.5 0 0 1 5 18V4.5a1 1 0 0 1 1-1Zm2 4h7M8 11h7M8 14.5h4.5" />,
  course: <path d="m3 9 9-4.5L21 9l-9 4.5L3 9Zm4 3.2v4.6c3.1 1.9 6.9 1.9 10 0v-4.6M8.5 20h7" />,
  training: <path d="M6 3.5h12V21H8a2 2 0 0 1-2-2V3.5Zm3 4h6M9 11h6M9 14.5h4" />,
  contest: <path d="M4 20v-8m5 8V5m5 15v-6m5 6V8" />,
  records: <path d="M4 4h16v16H4V4Zm4 11V9m4 6V7m4 8v-4" />,
  discuss: <path d="M4 5h16v11H9l-5 4V5Z" />,
  article: <path d="M5 3.5h14V21H5V3.5ZM8 8h8M8 12h8M8 16h5" />,
  help: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.1-11a2.25 2.25 0 1 1 3 2.1c-.7.3-.9.8-.9 1.5v.5m0 3h.01" />,
  ticket: <path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Z" />,
  admin: <path d="M4 5h16v14H4V5Zm4 4h8m-8 4h8m-8 4h5" />,
  search: <path d="m20 20-4.5-4.5m2.5-5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0Z" />,
  mail: <path d="M3 5h18v14H3V5Zm1 1 8 7 8-7" />,
  bell: <path d="M6 17h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v4.5L6 17Zm4 2.5h4" />,
  pen: <path d="m4 20 1-5L16 4l4 4L9 19l-5 1ZM14 6l4 4" />,
};

function Icon({ name }: { name: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {iconPaths[name]}
    </svg>
  );
}

function NavItems({
  items,
  active,
}: {
  items: readonly (readonly [NavKey, string, string])[];
  active: NavKey;
}) {
  return (
    <ul>
      {items.map(([key, label, href]) => (
        <li key={key} title={label}>
          <a className={active === key ? "active" : ""} href={href}>
            <span className="icon">
              <Icon name={key} />
            </span>
            <span className="title">{label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function AppShell({
  children,
  active,
  user,
  title,
  breadcrumb,
}: {
  children: ReactNode;
  active: NavKey;
  user?: SessionUser | null;
  title?: string;
  breadcrumb?: Array<{ label: string; href?: string }>;
}) {
  const displayName = user?.displayName || user?.handle || "";
  const crumbs =
    breadcrumb ??
    (title && active !== "home" ? [{ label: title }] : []);

  return (
    <div className="lfe-body app-frame" id="app">
      <header className="top-bar">
        <div className="left">
          <a className="logo-link" href="/" aria-label="OpenLuogu 首页">
            <span className="openluogu-logo">
              <span className="openluogu-logo-mark">O</span>
              <span className="openluogu-logo-word">OpenLuogu</span>
            </span>
          </a>
          {crumbs.length ? (
            <div className="breadcrumb" aria-label="面包屑">
              {crumbs.map((crumb, index) => (
                <span key={`${crumb.label}-${index}`}>
                  {index ? <span className="sep">/</span> : null}
                  {crumb.href ? (
                    <a href={crumb.href}>{crumb.label}</a>
                  ) : (
                    <span aria-current="page">{crumb.label}</span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <div className="breadcrumb" aria-label="产品导航">
              <a href="/class">OpenLuogu 网校</a>
              <a href="/ti">OpenLuogu 有题</a>
            </div>
          )}
        </div>
        <div className="right">
          <div className="user-nav">
            <form className="nav-search" action="/problem/list">
              <span className="search-wrap">
                <input
                  aria-label="输入题号搜索题目"
                  name="q"
                  placeholder="输入题号搜索题目"
                  type="search"
                />
              </span>
              <button className="link" title="搜索题目" type="submit">
                <Icon name="search" />
              </button>
            </form>
            <a className="link" href="/ticket" title="工单与私信">
              <Icon name="mail" />
            </a>
            <a className="link" href="/user/notification" title="通知">
              <Icon name="bell" />
            </a>
            <a className="link" href="/discuss" title="发布内容">
              <Icon name="pen" />
            </a>
            {user ? (
              <a
                className="avatar"
                href={`/user/${encodeURIComponent(user.handle)}`}
                title={displayName}
              >
                {user.avatarUrl ? (
                  <img alt={displayName} src={user.avatarUrl} />
                ) : (
                  <span aria-hidden="true">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </a>
            ) : (
              <a className="login-link" href="/login">
                登录
              </a>
            )}
          </div>
        </div>
      </header>

      <nav className="sidebar lside bar hide nav-scrollbar" aria-label="主导航">
        <div className="nav-group">
          <NavItems items={primaryNav} active={active} />
        </div>
        <div className="nav-group">
          <NavItems items={communityNav} active={active} />
        </div>
        <div className="nav-group on-expand">
          <span className="group-title">
            <span className="title">更多功能</span>
          </span>
          <NavItems items={moreNav} active={active} />
          {user?.role === "admin" ? (
            <NavItems items={[["admin", "管理后台", "/admin"]]} active={active} />
          ) : null}
        </div>
      </nav>

      <div className="main-container lside-nav">
        <main>
          {title ? <h1 className="sr-only">{title}</h1> : null}
          {children}
        </main>
        <footer>
          <p>
            <a href="/help">关于 OpenLuogu</a> · <a href="/help">帮助中心</a> ·{" "}
            <a href="/ticket">联系我们</a> · <a href="/discuss">社区规则</a>
          </p>
          <p className="copyright">
            在 OpenLuogu，享受 Coding 的欢乐 · © 2026 OpenLuogu. MIT License.
          </p>
        </footer>
      </div>
    </div>
  );
}
