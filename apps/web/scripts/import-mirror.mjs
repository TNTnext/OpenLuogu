import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { load } from "cheerio";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(appRoot, "../..");
const source = path.resolve(
  process.argv[2] ??
    path.join(repoRoot, "fixtures/reference-frontend/luogu-mirror/mirror"),
);
const target = path.join(appRoot, "mirror");
const skippedAssetExtensions = new Set([".js", ".map", ".php"]);
const fontExtensions = new Set([".woff2", ".woff", ".ttf"]);
const require = createRequire(import.meta.url);
const katexFontRoot = path.join(
  path.dirname(require.resolve("katex/package.json")),
  "dist",
  "fonts",
);
const placeholderImage =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='8' fill='%23eaf2fb'/%3E%3Cpath d='M16 44l10-12 7 8 6-7 9 11H16z' fill='%2398afc8'/%3E%3Ccircle cx='23' cy='23' r='5' fill='%2398afc8'/%3E%3C/svg%3E";

const pageDefinitions = [
  { key: "@page/home", sourceRoute: "/" },
  { key: "@page/problem-list", sourceRoute: "/problem/list" },
  { key: "@page/problem-detail", sourceRoute: "/problem/P1001" },
  { key: "@page/contest-list", sourceRoute: "/contest/list" },
  { key: "@page/contest-detail", sourceRoute: "/contest/1" },
  { key: "@page/discussion-list", sourceRoute: "/discuss" },
  { key: "@page/discussion-detail", sourceRoute: "/discuss/1025406" },
  { key: "@page/article-list", sourceRoute: "/article" },
  { key: "@page/article-detail", sourceRoute: "/article/collection/209" },
  { key: "@page/training-list", sourceRoute: "/training/list" },
  { key: "@page/training-detail", sourceRoute: "/training/list" },
  { key: "@page/record-list", sourceRoute: "/record/list?user=2431068" },
  { key: "@page/record-detail", sourceRoute: "/record/list?user=2431068" },
  { key: "@page/class", sourceRoute: "class.luogu.com.cn/" },
  { key: "@page/class-detail", sourceRoute: "class.luogu.com.cn/" },
  { key: "@page/help", sourceRoute: "help.luogu.com.cn/" },
  { key: "@page/ticket", sourceRoute: "/ticket" },
  { key: "@page/auth", sourceRoute: "/user/setting" },
  { key: "@page/user", sourceRoute: "/user/2431068" },
  { key: "@page/admin", sourceRoute: "/judgement/admins" },
  { key: "@page/api", sourceRoute: "help.luogu.com.cn/" },
];

function fail(message) {
  throw new Error(message);
}

function normalizeRelative(value) {
  return String(value).replaceAll("\\", "/").replace(/^\.\//, "");
}

function publicAssetPath(relative) {
  return `/__a/${path.posix.basename(normalizeRelative(relative))}`;
}

function sourceUrl(value) {
  const decoded = String(value)
    .trim()
    .replaceAll("&amp;", "&")
    .replaceAll("&#38;", "&");
  if (decoded.startsWith("//")) return `https:${decoded}`;
  return decoded;
}

function sourceOrigin(pageKey) {
  if (pageKey === "@page/class" || pageKey === "@page/class-detail") {
    return "https://class.luogu.com.cn";
  }
  if (pageKey === "@page/help" || pageKey === "@page/api") {
    return "https://help.luogu.com.cn";
  }
  return "https://www.luogu.com.cn";
}

function absoluteSourceUrl(raw, origin) {
  const value = sourceUrl(raw);
  if (!value) return value;
  if (/^(?:data|blob|mailto|tel|javascript):/i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  if (/^https?:\/\//i.test(value)) return value;
  try {
    return new URL(value, `${origin}/`).toString();
  } catch {
    return value;
  }
}

function isRemote(value) {
  return /^(?:https?:)?\/\//i.test(String(value).trim());
}

function resolveAsset(raw, remoteAssets, origin) {
  const value = absoluteSourceUrl(raw, origin);
  const candidates = [
    value,
    value.split("#")[0],
    value.replace(/^http:\/\//, "https://"),
  ];
  for (const candidate of candidates) {
    const relative = remoteAssets.get(candidate);
    if (relative) return normalizeRelative(relative);
  }
  return null;
}

function isCapturedAvatar(value) {
  return /(?:cdn|fecdn)\.luogu\.(?:com\.cn|org)\/upload\/usericon\//i.test(
    sourceUrl(value),
  );
}

function isCapturedLogo(value) {
  return (
    /(?:logo-full|logo-single|logo)\.(?:png|svg)/i.test(sourceUrl(value)) &&
    /luogu/i.test(sourceUrl(value))
  );
}

function localiseAssetValue(
  raw,
  remoteAssets,
  usedAssets,
  fallback = null,
  origin = "https://www.luogu.com.cn",
) {
  const value = String(raw ?? "").trim();
  if (!value || /^(?:data|blob|mailto|tel):/i.test(value)) return value;
  if (isCapturedAvatar(value)) return "/assets/avatar.svg";
  if (isCapturedLogo(value)) return "/assets/logo.svg";

  const relative = resolveAsset(value, remoteAssets, origin);
  if (relative) {
    usedAssets.add(relative);
    return publicAssetPath(relative);
  }
  if (/^\/assets\//i.test(value)) return value;
  if (!isRemote(value) && !/^\/(?:img|assets|static)\//i.test(value)) {
    return value;
  }
  return fallback;
}

const fontFiles = new Map();
const fontSources = new Map();

function registerFont(basename, filename, sourceUrl) {
  const extension = path.extname(basename).toLowerCase();
  if (!fontExtensions.has(extension) || fontFiles.has(basename)) return;
  fontFiles.set(basename, filename);
  fontSources.set(basename, sourceUrl);
}

function localiseFontValue(raw) {
  const clean = String(raw ?? "").split(/[?#]/, 1)[0].replaceAll("\\", "/");
  const match = path.posix.basename(clean).match(
    /(KaTeX_[A-Za-z0-9_-]+?)(?:\.[a-f0-9]{6,})?\.(woff2|woff|ttf|eot)$/i,
  );
  if (!match) return null;
  let extension = match[2].toLowerCase();
  if (extension === "eot") {
    extension = "woff2";
  }
  const basename = `${match[1]}.${extension}`;
  return fontFiles.has(basename) ? publicAssetPath(basename) : null;
}

function sanitizeCss(css, remoteAssets, usedAssets, origin) {
  let output = String(css);
  output = output.replace(
    /url\(\s*(["']?)([^"')\s]+)\1\s*\)/gi,
    (match, _quote, raw) => {
      const font = localiseFontValue(raw);
      if (font) return `url("${font}")`;
      if (
        !isRemote(raw) &&
        !/^\/?(?:img|assets|static|fonts?)\//i.test(raw)
      ) {
        return match;
      }
      const local = localiseAssetValue(
        raw,
        remoteAssets,
        usedAssets,
        null,
        origin,
      );
      return local
        ? `url("${local.replaceAll('"', '\\"')}")`
        : `url("${placeholderImage}")`;
    },
  );
  output = output.replace(
    /@import\s+(?:url\(\s*)?(["']?)(https?:\/\/[^"')\s]+)\1\s*\)?[^;]*;/gi,
    (_match, _quote, raw) => {
      const local = localiseAssetValue(
        raw,
        remoteAssets,
        usedAssets,
        null,
        origin,
      );
      return local ? `@import url("${local}");` : "";
    },
  );
  return output;
}

function sanitizeSrcset(value, remoteAssets, usedAssets, origin) {
  return String(value)
    .split(",")
    .map((candidate) => {
      const [url, ...descriptor] = candidate.trim().split(/\s+/);
      const local =
        localiseAssetValue(
          url,
          remoteAssets,
          usedAssets,
          placeholderImage,
          origin,
        ) ??
        placeholderImage;
      return [local, ...descriptor].join(" ");
    })
    .filter(Boolean)
    .join(", ");
}

function localiseNavigationLink(raw, origin) {
  const value = sourceUrl(raw);
  if (!value) return value;
  if (/^(?:mailto|tel):/i.test(value)) return value;
  if (/^javascript:/i.test(value)) return "";
  const absolute = absoluteSourceUrl(value, origin);

  let url;
  try {
    url = new URL(absolute);
  } catch {
    return value;
  }
  const host = url.hostname.toLowerCase();
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const suffix = `${pathname === "/" ? "" : pathname}${url.search}${url.hash}`;

  if (host === "ti.luogu.com.cn") return `/ti${suffix}`;
  if (host === "class.luogu.com.cn") {
    if (pathname === "/order/cart") return `/class${url.search}${url.hash}`;
    if (pathname === "/service") return `/ticket${url.search}${url.hash}`;
    return `/class${suffix}`;
  }
  if (host === "help.luogu.com.cn") {
    if (pathname === "/rules/community") {
      return `/help-center/community-rules${url.hash}`;
    }
    if (pathname === "/rules/academic") {
      return `/help-center/community-rules${url.hash}`;
    }
    if (pathname === "/manual/class") return `/class${url.hash}`;
    if (
      [
        "/manual/class/after-sales",
        "/manual/class/course-enroll",
        "/manual/class/system-requirement",
      ].includes(pathname)
    ) {
      return `/help-center/class-enroll${url.hash}`;
    }
    if (pathname === "/manual/luogu") {
      return `/help-center/submit-code${url.hash}`;
    }
    if (pathname === "/contact-us") return `/ticket${url.hash}`;
    if (pathname === "/release-note") return `/help-center${url.hash}`;
    if (pathname.startsWith("/ula/")) {
      return `/help-center/community-rules${url.hash}`;
    }
    if (pathname === "/" || pathname === "/about-us") {
      return `/help-center${url.hash}`;
    }
    return `/help-center${suffix}`;
  }
  if (host === "www.luogu.com.cn") {
    if (pathname === "/") return `/${url.search}${url.hash}`;
    if (pathname === "/me") return `/user${url.hash}`;
    if (pathname === "/course") return `/class${url.hash}`;
    if (pathname === "/learn") return `/training/list${url.hash}`;
    if (pathname === "/service") return `/ticket${url.hash}`;
    if (pathname === "/order/cart") return `/class${url.hash}`;
    if (pathname === "/auth/login") return `/login${url.search}${url.hash}`;
    if (pathname === "/auth/register") return `/register${url.search}${url.hash}`;
    return `${pathname}${url.search}${url.hash}`;
  }
  if (host === "docs.lgapi.cn") return "/api";
  if (host === "github.com" && pathname.startsWith("/luogu-dev")) {
    return "https://github.com/TNTnext/OpenLuogu";
  }
  if (
    host === "beian.miit.gov.cn" ||
    host.endsWith("cnzz.com") ||
    host.endsWith("taobao.com")
  ) {
    return "";
  }
  return value;
}

function sanitizeHtml(html, pageKey, remoteAssets, usedAssets) {
  const $ = load(html, { decodeEntities: true });
  const origin = sourceOrigin(pageKey);

  $("script, iframe, noscript, base").remove();
  $("*")
    .contents()
    .filter((_, node) => node.type === "comment")
    .remove();
  $(
    ".mobile-nav-container, .mobile-nav, .mobile-menu, .mobile-action, .mobile-toc, [class*='tocMobile_'], .rside, .navbar__toggle, .navbar-sidebar, .navbar__items--right > .toggle_WMbr, .navbarSearchContainer_g7Aj",
  ).remove();
  $(
    "meta[name='csrf-token'], meta[http-equiv='refresh'], meta[http-equiv='Content-Security-Policy']",
  ).remove();
  $("link[rel='modulepreload'], link[rel='prefetch'], link[rel='preload']").remove();
  $(
    "[onclick], [onload], [onerror], [onkeydown], [onkeyup], [onchange]",
  ).each((_, element) => {
    const node = $(element);
    for (const name of [
      "onclick",
      "onload",
      "onerror",
      "onkeydown",
      "onkeyup",
      "onchange",
    ]) {
      node.removeAttr(name);
    }
  });

  $("[src], [poster]").each((_, element) => {
    const node = $(element);
    const attrName = node.attr("src") !== undefined ? "src" : "poster";
    const value = node.attr(attrName);
    if (!value) return;
    node.attr(
      attrName,
      localiseAssetValue(
        value,
        remoteAssets,
        usedAssets,
        placeholderImage,
        origin,
      ),
    );
  });

  $("[srcset]").each((_, element) => {
    const node = $(element);
    node.attr(
      "srcset",
      sanitizeSrcset(node.attr("srcset"), remoteAssets, usedAssets, origin),
    );
  });

  $("link[href]").each((_, element) => {
    const node = $(element);
    const value = node.attr("href") ?? "";
    const rel = (node.attr("rel") ?? "").toLowerCase();
    const local = localiseAssetValue(
      value,
      remoteAssets,
      usedAssets,
      null,
      origin,
    );
    if (rel.includes("stylesheet") && local) node.attr("href", local);
    else node.remove();
  });

  $("a[href]").each((_, element) => {
    const node = $(element);
    const href = node.attr("href") ?? "";
    const unsupported =
      /^\/(?:chat|image|paste|theme|ranking(?:\/|$)|judgement(?:\/|$)|user\/notification(?:\/|$))/.test(
        href,
      );
    if (unsupported) {
      const item = node.closest("li");
      if (item.length) item.remove();
      else node.remove();
      return;
    }
    if (href.includes("linlinlearnoi")) {
      node.attr("href", href.replaceAll("linlinlearnoi", "openluogu"));
    }
    if (href.includes("2431068")) {
      node.attr("href", href.replace(/\/user\/2431068/g, "/user"));
    }
    if (href.includes("item.taobao.com") || href.includes("s4.cnzz.com")) {
      node.remove();
      return;
    }
    const local = localiseNavigationLink(href, origin);
    if (!local) {
      node.remove();
      return;
    }
    if (
      /^\/(?:chat|image|paste|theme|ranking|judgement)(?:\/|$)/.test(local)
    ) {
      node.remove();
      return;
    }
    node.attr("href", local);
    if (local.startsWith("/") || local.startsWith("#")) {
      node.removeAttr("target").removeAttr("rel");
      node.find(".iconExternalLink_JpHR").remove();
    } else if (
      isRemote(local) &&
      !local.startsWith("https://github.com/TNTnext/OpenLuogu")
    ) {
      node.attr("rel", "nofollow noopener noreferrer").attr("target", "_blank");
    }
  });

  $("body *")
    .contents()
    .filter((_, node) => node.type === "text")
    .each((_, node) => {
      node.data = node.data.replace(
        /https?:\/\/\S*?luogu(?:\.com\.cn)?\S*/gi,
        "",
      );
    });

  $("[style]").each((_, element) => {
    const node = $(element);
    node.attr(
      "style",
      sanitizeCss(node.attr("style") ?? "", remoteAssets, usedAssets, origin),
    );
  });
  $("style").each((_, element) => {
    const node = $(element);
    node.text(sanitizeCss(node.text(), remoteAssets, usedAssets, origin));
  });

  $(".footer-container .img-container, .footer-container .bold").remove();
  $("img[alt='Luogu'], img[alt='luogu']").attr("alt", "OpenLuogu");

  const titles = {
    "@page/home": "首页",
    "@page/problem-list": "题目列表",
    "@page/problem-detail": "题目详情",
    "@page/contest-list": "比赛",
    "@page/contest-detail": "比赛详情",
    "@page/discussion-list": "讨论社区",
    "@page/discussion-detail": "讨论详情",
    "@page/article-list": "文章广场",
    "@page/article-detail": "文章详情",
    "@page/training-list": "训练题单",
    "@page/training-detail": "训练详情",
    "@page/record-list": "评测记录",
    "@page/record-detail": "评测详情",
    "@page/class": "网校",
    "@page/class-detail": "课程",
    "@page/help": "帮助中心",
    "@page/ticket": "帮助工单",
    "@page/auth": "账号",
    "@page/user": "个人中心",
    "@page/admin": "管理后台",
    "@page/api": "开放 API",
  };
  $("title").text(`${titles[pageKey] ?? "OpenLuogu"} - OpenLuogu`);
  $("meta[name='description']").remove();
  $("meta[property^='og:'], meta[name^='twitter:']").remove();
  $("head").append(
    '<meta name="description" content="OpenLuogu 是可自托管、可二次开发的开源算法学习与在线评测平台。">',
  );
  $("link[rel='icon'], link[rel='shortcut icon']").remove();
  $("head").append('<link rel="icon" href="/assets/favicon.svg">');
  $("head").append('<meta name="application-name" content="OpenLuogu">');
  $("head").append('<meta name="theme-color" content="#f4f7fb">');
  $("meta[name='viewport']").attr("content", "width=1440");
  $("body").attr("data-openluogu-page", pageKey.replace("@page/", ""));

  let output = $.html();
  output = output
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replaceAll("linlinlearnoi", "openluogu")
    .replaceAll("2431068", "1000")
    .replaceAll("洛谷网校", "OpenLuogu 网校")
    .replaceAll("洛谷有题", "OpenLuogu 有题")
    .replaceAll("洛谷", "OpenLuogu")
    .replace(/\bLuogu\b/g, "OpenLuogu")
    .replace(/OpenLuoguOpenLuogu/g, "OpenLuogu")
    .replace(/OpenLuogu\s+OpenLuogu/g, "OpenLuogu")
    .replace(/https?:\/\/(?:www|class|ti|help)\.luogu\.com\.cn/gi, "")
    .replace(/OpenLuogu © Developed by the Luogu Dev Team/g, "OpenLuogu contributors")
    .replace(/上海OpenLuogu网络科技有限公司/g, "OpenLuogu contributors")
    .replace(/(?:沪|京|粤|浙)ICP备[^<]*/gi, "")
    .replace(/增值电信业务经营许可证[^<]*/gi, "")
    .replace(
      /(?:Copyright\s*)?©?\s*(?:20\d{2}\s*[-,–]\s*)?20\d{2}[,，]?\s*©?\s*OpenLuogu\.?\s*All rights reserved\./gi,
      "© 2026 OpenLuogu contributors",
    )
    .replace(/2013-2026, © OpenLuogu All rights reserved\./g, "© 2026 OpenLuogu contributors");

  const rendered = load(output, { decodeEntities: true });
  const visibleText = rendered("body").text().replace(/\s+/g, " ");
  const issues = [
    ["captured account", /linlinlearnoi|2431068/i],
    ["session cookie", /ol_session\s*=/i],
    ["stale CSRF token", /csrf-token/i],
    ["remote script", /<script[^>]+https?:\/\//i],
    ["commented script", /<!--[\s\S]*?(?:script|recaptcha)[\s\S]*?-->/i],
    ["old domain", /(?:www|class|ti|help)\.luogu\.com\.cn/i],
    ["old brand text", /洛谷|\bLuogu\b/i, visibleText],
    ["ICP filing", /ICP备|增值电信业务经营许可证/i],
  ]
    .map(([name, pattern, source = output]) => {
      const match = source.match(pattern);
      if (!match) return null;
      const offset = Math.max(0, (match.index ?? 0) - 90);
      return [
        name,
        `${match[0]} :: ${source.slice(offset, offset + 240).replaceAll("\n", " ")}`,
      ];
    })
    .filter(Boolean);
  if (issues.length) {
    fail(
      `${pageKey} still contains ${issues
        .map(([name, context]) => `${name} (${context})`)
        .join(", ")}`,
    );
  }
  return output;
}

function hashFile(filename) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(filename))
    .digest("hex");
}

if (!fs.existsSync(path.join(source, "manifest.json"))) {
  fail(`Mirror source is missing manifest.json: ${source}`);
}

const sourceManifest = JSON.parse(
  fs.readFileSync(path.join(source, "manifest.json"), "utf8"),
);
const sourcePages = new Map(Object.entries(sourceManifest.pages ?? {}));

for (const [remote, relative] of Object.entries(
  sourceManifest.assets ?? {},
)) {
  let remoteBasename = "";
  try {
    remoteBasename = path.posix.basename(new URL(remote).pathname);
  } catch {
    continue;
  }
  const fontName = remoteBasename.match(
    /(KaTeX_[A-Za-z0-9_-]+\.(?:woff2|woff|ttf))$/i,
  )?.[1];
  if (!fontName) continue;
  const filename = path.join(source, normalizeRelative(relative));
  if (fs.existsSync(filename)) {
    registerFont(fontName, filename, remote);
  }
}
for (const basename of fs.readdirSync(katexFontRoot)) {
  registerFont(
    basename,
    path.join(katexFontRoot, basename),
    `https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/fonts/${basename}`,
  );
}

const remoteAssets = new Map(
  Object.entries(sourceManifest.assets ?? {})
    .filter(([, relative]) => {
      const extension = path.extname(relative).toLowerCase();
      return !skippedAssetExtensions.has(extension);
    })
    .map(([remote, relative]) => [sourceUrl(remote), normalizeRelative(relative)]),
);
const usedAssets = new Set();
const outputPages = {};
const pageReport = [];

function originForAsset(relative) {
  const remote = [...remoteAssets.entries()].find(
    ([, local]) => local === relative,
  )?.[0];
  if (!remote) return "https://www.luogu.com.cn";
  try {
    return new URL(remote).origin;
  } catch {
    return "https://www.luogu.com.cn";
  }
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(path.join(target, "site", "pages"), { recursive: true });
fs.mkdirSync(path.join(target, "assets"), { recursive: true });
for (const [basename, filename] of fontFiles) {
  fs.copyFileSync(filename, path.join(target, "assets", basename));
}

for (const definition of pageDefinitions) {
  const relative = sourcePages.get(definition.sourceRoute);
  if (!relative) fail(`Source mirror is missing ${definition.sourceRoute}`);
  const filename = path.join(source, normalizeRelative(relative));
  if (!fs.existsSync(filename)) fail(`Source page does not exist: ${filename}`);

  const html = sanitizeHtml(
    fs.readFileSync(filename, "utf8"),
    definition.key,
    remoteAssets,
    usedAssets,
  );
  const outputRelative = `site/pages/${definition.key.replace(/^@page\//, "")}.html`;
  fs.writeFileSync(path.join(target, outputRelative), html);
  outputPages[definition.key] = outputRelative;
  pageReport.push({
    route: definition.key,
    sourceRoute: definition.sourceRoute,
    sourcePage: normalizeRelative(relative),
    output: outputRelative,
  });
}

const queuedAssets = [...usedAssets];
const processedAssets = new Set();
while (queuedAssets.length) {
  const relative = normalizeRelative(queuedAssets.shift());
  if (processedAssets.has(relative)) continue;
  processedAssets.add(relative);

  const sourceFile = path.join(source, relative);
  if (!fs.existsSync(sourceFile)) {
    fail(`Referenced mirror asset is missing: ${relative}`);
  }
  const outputFile = path.join(
    target,
    "assets",
    path.posix.basename(relative),
  );
  if (path.extname(relative).toLowerCase() === ".css") {
    const before = new Set(usedAssets);
    const css = sanitizeCss(
      fs.readFileSync(sourceFile, "utf8"),
      remoteAssets,
      usedAssets,
      originForAsset(relative),
    );
    fs.writeFileSync(outputFile, css);
    for (const added of usedAssets) {
      if (!before.has(added)) queuedAssets.push(added);
    }
  } else {
    fs.copyFileSync(sourceFile, outputFile);
  }
}

const outputAssets = Object.fromEntries(
  [...processedAssets]
    .map((relative) => {
      const remote = [...remoteAssets.entries()].find(
        ([, local]) => local === relative,
      )?.[0];
      return remote ? [remote, relative] : null;
    })
    .filter(Boolean),
);
for (const [basename, sourceUrl] of fontSources) {
  outputAssets[sourceUrl] = `assets/${basename}`;
}

const outputManifest = {
  generatedAt: new Date().toISOString(),
  source: "luogu-mirror-20261129.zip",
  desktopOnly: true,
  pages: outputPages,
  assets: outputAssets,
};
fs.writeFileSync(
  path.join(target, "manifest.json"),
  `${JSON.stringify(outputManifest, null, 2)}\n`,
);

const provenance = {
  project: "OpenLuogu",
  generatedAt: new Date().toISOString(),
  sourceArchive: "luogu-mirror-20261129.zip",
  scope:
    "Complete desktop page DOM imported from the supplied frontend snapshot. Captured account data, session state, CSRF tokens, executable scripts and mobile navigation were removed; styles, fonts and referenced media were localised.",
  licensing:
    "The MIT license covers project-owned code and original OpenLuogu assets. Imported reference assets retain their upstream provenance and are not relicensed by MIT.",
  pages: pageReport,
  assets: [...processedAssets].sort().map((relative) => {
    const remote =
      Object.entries(outputAssets).find(([, local]) => local === relative)?.[0] ??
      null;
    return {
      output: `assets/${path.posix.basename(relative)}`,
      originalPath: relative,
      sourceUrl: remote,
      sha256: hashFile(path.join(target, "assets", path.posix.basename(relative))),
    };
  }).concat(
    [...fontFiles.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([basename, sourceUrl]) => ({
        output: `assets/${basename}`,
        originalPath: `dist/fonts/${basename}`,
        sourceUrl: fontSources.get(basename) ?? sourceUrl,
        sha256: hashFile(path.join(target, "assets", basename)),
      })),
  ),
};
fs.writeFileSync(
  path.join(target, "provenance.json"),
  `${JSON.stringify(provenance, null, 2)}\n`,
);

const totalBytes = [...processedAssets].reduce(
  (total, relative) =>
    total + fs.statSync(path.join(target, "assets", path.posix.basename(relative))).size,
  0,
);
console.log(
  JSON.stringify({
    pages: pageReport.length,
    assets: processedAssets.size,
    megabytes: Number((totalBytes / 1024 / 1024).toFixed(2)),
    target,
  }),
);
