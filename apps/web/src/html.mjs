import { load } from "cheerio";
import { jsonEmbed, mirrorPageKey, readMirrorPage } from "./data.mjs";
import { patchMirrorPage } from "./mirror-view.mjs";

function isRemoteAsset(value = "") {
  return /^(?:https?:)?\/\//i.test(value);
}

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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
    const active =
      navMap.some(
        ([prefix]) =>
          current === prefix || current.startsWith(`${prefix}/`),
      ) && navMap.some(([prefix]) => href === prefix);
    if (active) {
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
  $(".user-nav .avatar img").attr(
    "alt",
    context.user ? context.user.displayName : "登录",
  );
  $(
    ".top-bar .user-nav > a[href='/chat'], .top-bar .user-nav > a[href='/user/notification']",
  ).each((_, element) => {
    const link = $(element);
    if (!context.user) {
      link.attr(
        "href",
        `/login?next=${encodeURIComponent(context.pathname)}`,
      );
    }
  });

  $(".ol-user-chip, .ol-login-link, .ol-register-link").remove();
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
    if (text.includes("用户协议")) {
      link.attr("href", "/help-center/community-rules");
    }
    if (text.includes("联系")) link.attr("href", "/ticket");
    if (text.includes("社区规则")) {
      link.attr("href", "/help-center/community-rules");
    }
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
  $("link[href='/assets/openluogu.css']").remove();
  $("head").append('<link rel="stylesheet" href="/assets/openluogu.css">');
  $("body").addClass("ol-desktop");
  $("body").append(
    `<script id="openluogu-bootstrap" type="application/json">${jsonEmbed(
      bootstrap,
    )}</script>`,
  );
  $("body").append('<script src="/assets/openluogu.js" defer></script>');
}

function addErrorNotice($, error) {
  if (!error || $("[data-openluogu-notice]").length) return;
  const target = $(".columba-content-wrap").first();
  if (target.length) {
    target.prepend(
      `<div class="l-card ol-data-notice" data-openluogu-notice role="alert">数据服务提示：${escapeHtml(
        error,
      )}</div>`,
    );
  }
}

export function renderDocument({
  html,
  pageKey = "@page/home",
  data = {},
  context,
}) {
  const $ = load(html, { decodeEntities: true });
  cleanDocument($);
  applyBrand($, context);
  rewriteNavigation($, context);
  applySession($, context);
  patchMirrorPage($, { pageKey, data, context });
  addErrorNotice($, data.error ?? context.apiError);
  addOpenLuoguAssets($, context);
  return $.html();
}

export function renderMirrorPage({
  pathname,
  pageKey = mirrorPageKey(pathname),
  data = {},
  context,
  title,
  pending = false,
}) {
  const html = readMirrorPage(pageKey);
  return renderDocument({
    html,
    pageKey,
    data,
    context: {
      ...context,
      pathname,
      title,
      pending,
    },
  });
}
