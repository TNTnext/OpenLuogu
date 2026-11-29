import { load } from "cheerio";
import { jsonEmbed, readMirrorPage } from "./data.mjs";
import { escapeHtml } from "./templates.mjs";

function isRemoteAsset(value = "") {
  return /^(?:https?:)?\/\//i.test(value);
}

function shellPathFor(pathname) {
  if (pathname === "/") return "@shell/home";
  if (pathname === "/class" || pathname.startsWith("/class/")) {
    return "@shell/class";
  }
  if (pathname === "/help-center" || pathname.startsWith("/help-center/")) {
    return "@shell/help";
  }
  if (pathname === "/ti") return "@shell/problem-list";
  if (pathname === "/problem/list") return "@shell/problem-list";
  if (pathname.startsWith("/problem/")) return "@shell/problem-detail";
  if (pathname === "/contest/list") return "@shell/contest-list";
  if (pathname.startsWith("/contest/")) return "@shell/contest-detail";
  if (pathname === "/discuss") return "@shell/discussion-list";
  if (pathname.startsWith("/discuss/")) return "@shell/discussion-detail";
  if (pathname === "/article") return "@shell/article-list";
  if (pathname.startsWith("/article/")) return "@shell/article-detail";
  if (pathname === "/training/list") return "@shell/training-list";
  if (pathname.startsWith("/training/")) return "@shell/training-list";
  if (pathname === "/record/list") return "@shell/record-list";
  if (pathname.startsWith("/record/")) return "@shell/record-list";
  if (pathname === "/ticket") return "@shell/ticket";
  return "@shell/problem-list";
}

function setText($, selector, value) {
  const node = $(selector).first();
  if (node.length) node.text(value);
}

function cleanDocument($) {
  $("script").remove();
  $("iframe, noscript").remove();
  $("meta[http-equiv='refresh']").remove();
  $("meta[http-equiv='Content-Security-Policy']").remove();
  $("meta[name='csrf-token']").remove();
  $("link[rel='modulepreload'], link[rel='prefetch']").remove();
  $("[onclick], [onload], [onerror]").each((_, element) => {
    $(element).removeAttr("onclick").removeAttr("onload").removeAttr("onerror");
  });

  $("link[href]").each((_, element) => {
    const value = $(element).attr("href") ?? "";
    if (isRemoteAsset(value)) $(element).remove();
  });
  $("img[src]").each((_, element) => {
    const value = $(element).attr("src") ?? "";
    if (isRemoteAsset(value)) $(element).attr("src", "/assets/avatar.svg");
  });
  $("[style]").each((_, element) => {
    const value = $(element).attr("style") ?? "";
    if (!/url\((['"]?)(?:https?:)?\/\//i.test(value)) return;
    $(element).attr(
      "style",
      value.replace(
        /url\((['"]?)(?:https?:)?\/\/.*?\1\)/gi,
        'url("/assets/avatar.svg")',
      ),
    );
  });
  $("a[href^='http://'], a[href^='https://']").each((_, element) => {
    $(element)
      .attr("rel", "nofollow noopener noreferrer")
      .attr("target", "_blank");
  });
}

function rewriteNavigation($, context) {
  const current = context.pathname;
  $("a[href]").each((_, element) => {
    const link = $(element);
    const href = link.attr("href") ?? "";
    if (href === "javascript:void 0" || href === "javascript:;") {
      link.removeAttr("href");
    }
    if (href === "/user/1000") link.attr("href", "/user");
    if (href.startsWith("/user/1000/")) {
      link.attr("href", href.replace("/user/1000", "/user"));
    }
  });

  const aliases = new Map([
    ["/me", "/user"],
    ["/course", "/class"],
    ["/learn", "/training/list"],
    ["/service", "/ticket"],
    ["/order/cart", "/help-center"],
    ["/record/list?user=1000", "/record/list"],
    ["/help-center/rules/community/", "/help-center/community-rules"],
    ["/help-center/rules/community", "/help-center/community-rules"],
    ["/help-center/manual/class/after-sales", "/help-center/class-enroll"],
    ["/help-center/manual/class/course-enroll", "/help-center/class-enroll"],
    [
      "/help-center/manual/class/system-requirement",
      "/help-center/class-enroll",
    ],
    ["/help-center/manual/luogu", "/help-center/submit-code"],
    ["/help-center/release-note", "/help-center"],
    ["/class/me", "/class"],
    ["/class/learn", "/class"],
    ["/class/course", "/class"],
  ]);
  $("a[href]").each((_, element) => {
    const link = $(element);
    const href = link.attr("href") ?? "";
    if (aliases.has(href)) link.attr("href", aliases.get(href));
    if (href.startsWith("/logout")) {
      link
        .attr("href", "/user")
        .attr("data-logout", "")
        .addClass("ol-top-logout");
    }
  });

  $("a[href]").each((_, element) => {
    const link = $(element);
    const href = link.attr("href") ?? "";
    if (!href.startsWith("/") && !href.startsWith("#")) return;
    link.removeAttr("target").removeAttr("rel");
    link.find(".iconExternalLink_JpHR").remove();
  });

  const navMap = [
    ["/problem/list", "/problem/list"],
    ["/contest/list", "/contest/list"],
    ["/discuss", "/discuss"],
    ["/article", "/article"],
    ["/training/list", "/training/list"],
    ["/record/list", "/record/list"],
    ["/class", "/class"],
    ["/ti", "/ti"],
  ];
  $(".sidebar .nav-group li a, .sidebar ul li a").each((_, element) => {
    const link = $(element);
    const href = link.attr("href") ?? "";
    if (navMap.some(([prefix]) => current === prefix || current.startsWith(`${prefix}/`)) && navMap.some(([prefix]) => href === prefix)) {
      link.addClass("router-link-active router-link-exact-active");
      link.attr("aria-current", "page");
      link.parent().addClass("active");
    } else {
      link.removeClass("router-link-active router-link-exact-active");
      link.removeAttr("aria-current");
      link.parent().removeClass("active");
    }
  });

  const firstGroup = $(".sidebar .nav-group ul").first();
  if (firstGroup.length) {
    firstGroup.find("li[data-openluogu-extension]").remove();
    firstGroup.append(
      `<li data-openluogu-extension title="开放 API"><a href="/api"><span class="icon ol-nav-icon">API</span><span class="title">开放 API</span></a></li>`,
    );
    firstGroup.append(
      `<li data-openluogu-extension title="帮助中心"><a href="/help-center"><span class="icon ol-nav-icon">?</span><span class="title">帮助中心</span></a></li>`,
    );
    if (context.user?.role === "admin") {
      firstGroup.append(
        `<li data-openluogu-extension title="管理后台"><a href="/admin"><span class="icon ol-nav-icon">A</span><span class="title">管理后台</span></a></li>`,
      );
    }
  }

  $(".breadcrumb a").each((_, element) => {
    const link = $(element);
    const text = link.text().trim();
    if (text.includes("网校")) link.attr("href", "/class");
    if (text.includes("有题")) link.attr("href", "/ti");
  });
}

function applySession($, context) {
  $(".rside").remove();
  $(".mobile-nav-container, .mobile-menu, .mobile-nav").remove();
  const avatarHref = context.user ? "/user" : "/login";
  $(".user-nav .avatar > a").attr("href", avatarHref);
  $(".user-nav .avatar img").attr(
    "src",
    context.user?.avatarUrl || "/assets/avatar.svg",
  );
  $(".user-nav .avatar img").attr("alt", context.user ? context.user.displayName : "登录");
  $(".top-bar .user-nav > a[href='/chat'], .top-bar .user-nav > a[href='/user/notification']").each(
    (_, element) => {
      const link = $(element);
      if (!context.user) link.attr("href", `/login?next=${encodeURIComponent(context.pathname)}`);
    },
  );

  if (context.user) {
    const userBadge = `<span class="ol-user-chip" title="${escapeHtml(
      context.user.displayName,
    )}">${escapeHtml(context.user.displayName.slice(0, 14))}</span>`;
    $(".user-nav .avatar").before(userBadge);
    $(".user-nav .ol-top-logout").attr("aria-label", "退出登录");
  } else {
    $(".user-nav .ol-top-logout").remove();
    $(".user-nav .avatar").before(
      '<a class="ol-login-link" href="/login">登录</a><a class="ol-register-link" href="/register">注册</a>',
    );
  }
}

function applyBrand($, context) {
  $("title").text(`${context.title} - OpenLuogu`);
  $("meta[name='description']").remove();
  $("head").append(
    `<meta name="description" content="OpenLuogu 是可自托管、可二次开发的开源算法学习与在线评测平台。">`,
  );
  $("meta[property^='og:']").remove();
  $("link[rel='icon'], link[rel='shortcut icon']").remove();
  $("head").append('<link rel="icon" href="/assets/favicon.svg">');
  $("head").append(
    '<link rel="preload" href="/assets/openluogu.css" as="style">',
  );
  $(".logo-link img, img.header-logo, .navbar__logo img").each((_, element) => {
    $(element)
      .attr("src", "/assets/logo.svg")
      .attr("alt", "OpenLuogu")
      .removeClass("mini");
  });
  $(".page-loading").remove();
  $("footer .copyright").html(
    '© 2026 OpenLuogu contributors · <a href="https://github.com/TNTnext/OpenLuogu">GitHub</a>',
  );
  $(".footer__copyright").text("© 2026 OpenLuogu contributors");
  $("footer a").each((_, element) => {
    const link = $(element);
    const text = link.text().trim();
    if (text.includes("关于")) link.attr("href", "/help-center");
    if (text.includes("用户协议")) link.attr("href", "/help-center/rules/community/");
    if (text.includes("联系")) link.attr("href", "/ticket");
    if (text.includes("社区规则")) link.attr("href", "/help-center/rules/community/");
  });
}

function addOpenLuoguAssets($, context) {
  const bootstrap = {
    pathname: context.pathname,
    query: context.query,
    user: context.user,
    csrfToken: context.csrfToken,
    recordId: context.recordId ?? null,
    pending: context.pending ?? false,
    version: "0.1.0",
  };
  $("head").append('<link rel="stylesheet" href="/assets/openluogu.css">');
  $("body").addClass("ol-desktop");
  $("body").append(
    `<script id="openluogu-bootstrap" type="application/json">${jsonEmbed(
      bootstrap,
    )}</script>`,
  );
  $("body").append('<script src="/assets/openluogu.js" defer></script>');
}

export function renderDocument({
  html,
  content,
  context,
  staticPage = false,
}) {
  const $ = load(html, { decodeEntities: true });
  cleanDocument($);
  applyBrand($, context);
  rewriteNavigation($, context);
  applySession($, context);

  if (!staticPage) {
    const main = $("main").first();
    if (main.length) {
      const contentWrap = main.find(".columba-content-wrap").first();
      if (contentWrap.length) {
        contentWrap.empty().append(content);
      } else {
        main.empty().append(content);
      }
    } else {
      $("body").prepend(`<main>${content}</main>`);
    }
  }

  if (context.apiError) {
    $("main").first().prepend(
      `<div class="ol-banner danger ol-global-banner">${escapeHtml(
        context.apiError,
      )}</div>`,
    );
  }

  addOpenLuoguAssets($, context);
  return $.html();
}

export function renderCustomPage({ pathname, content, context, title, pending }) {
  const html = readMirrorPage(shellPathFor(pathname));
  return renderDocument({
    html,
    content,
    context: {
      ...context,
      pathname,
      title,
      pending,
    },
    staticPage: false,
  });
}

export function renderMirrorPage({ pathname, search, context, title }) {
  const html = readMirrorPage(pathname, search);
  return renderDocument({
    html,
    context: {
      ...context,
      pathname,
      title,
    },
    staticPage: true,
  });
}
