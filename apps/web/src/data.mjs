import fs from "node:fs";
import path from "node:path";
import { apiOrigin, mirrorRoot } from "./config.mjs";

let manifestCache;

export function manifest() {
  manifestCache ??= JSON.parse(
    fs.readFileSync(path.join(mirrorRoot, "manifest.json"), "utf8"),
  );
  for (const [route, relative] of Object.entries(manifestCache.pages ?? {})) {
    manifestCache.pages[route] = relative.replaceAll("\\", "/");
  }
  for (const [remote, relative] of Object.entries(manifestCache.assets ?? {})) {
    manifestCache.assets[remote] = relative.replaceAll("\\", "/");
  }
  return manifestCache;
}

export function mirrorPageKey(pathname) {
  const value = String(pathname).replaceAll("\\", "/").replace(/\/+$/, "") || "/";
  if (value === "/") return "@page/home";
  if (value === "/problem/list" || value === "/ti") return "@page/problem-list";
  if (value.startsWith("/problem/")) return "@page/problem-detail";
  if (value === "/contest/list") return "@page/contest-list";
  if (value.startsWith("/contest/")) return "@page/contest-detail";
  if (value === "/discuss" || value === "/discussion") {
    return "@page/discussion-list";
  }
  if (value.startsWith("/discuss/") || value.startsWith("/discussion/")) {
    return "@page/discussion-detail";
  }
  if (value === "/article") return "@page/article-list";
  if (value.startsWith("/article/")) return "@page/article-detail";
  if (value === "/training/list" || value === "/learn") {
    return "@page/training-list";
  }
  if (value.startsWith("/training/")) return "@page/training-detail";
  if (value === "/record/list") return "@page/record-list";
  if (value.startsWith("/record/")) return "@page/record-detail";
  if (value === "/class") return "@page/class";
  if (value.startsWith("/class/")) return "@page/class-detail";
  if (value === "/help-center" || value.startsWith("/help-center/")) {
    return "@page/help";
  }
  if (value === "/ticket") return "@page/ticket";
  if (value === "/login" || value === "/register") return "@page/auth";
  if (value === "/user") return "@page/user";
  if (value === "/admin") return "@page/admin";
  if (value === "/api") return "@page/api";
  return "@page/problem-list";
}

export function resolveMirrorPage(pathname, search = "") {
  const pages = manifest().pages;
  let normalizedPath =
    String(pathname).replaceAll("\\", "/").replace(/\/+$/, "") || "/";
  normalizedPath = normalizedPath.replace(/^\/+@page\//, "@page/");
  if (normalizedPath.startsWith("/@page/")) {
    normalizedPath = normalizedPath.slice(1);
  }

  if (normalizedPath.startsWith("@page/")) {
    return pages[normalizedPath] ?? pages[mirrorPageKey("/")];
  }

  const shellAliases = new Map([
    ["@shell/home", "@page/home"],
    ["@shell/problem-list", "@page/problem-list"],
    ["@shell/problem-detail", "@page/problem-detail"],
    ["@shell/contest-list", "@page/contest-list"],
    ["@shell/contest-detail", "@page/contest-detail"],
    ["@shell/discussion-list", "@page/discussion-list"],
    ["@shell/discussion-detail", "@page/discussion-detail"],
    ["@shell/article-list", "@page/article-list"],
    ["@shell/article-detail", "@page/article-detail"],
    ["@shell/training-list", "@page/training-list"],
    ["@shell/record-list", "@page/record-list"],
    ["@shell/class", "@page/class"],
    ["@shell/help", "@page/help"],
    ["@shell/ticket", "@page/ticket"],
  ]);
  if (shellAliases.has(normalizedPath)) {
    return pages[shellAliases.get(normalizedPath)];
  }

  const candidates = [];

  if (normalizedPath === "/class" || normalizedPath.startsWith("/class/")) {
    candidates.push(
      `class.luogu.com.cn${normalizedPath.replace(/^\/class/, "") || "/"}`,
    );
  }
  if (normalizedPath === "/ti" || normalizedPath.startsWith("/ti/")) {
    candidates.push(
      `ti.luogu.com.cn${normalizedPath.replace(/^\/ti/, "") || "/"}`,
    );
  }
  if (
    normalizedPath === "/help-center" ||
    normalizedPath.startsWith("/help-center/")
  ) {
    candidates.push(
      `help.luogu.com.cn${normalizedPath.replace(/^\/help-center/, "") || "/"}`,
    );
  }

  candidates.push(`${normalizedPath}${search}`);
  candidates.push(normalizedPath);
  candidates.push(`${normalizedPath}/`);

  for (const candidate of candidates) {
    if (pages[candidate]) return pages[candidate];
  }
  const shellFallbacks = [
    ["/help-center", "@page/help"],
    ["/class", "@page/class"],
    ["/problem/", "@page/problem-detail"],
    ["/contest/", "@page/contest-detail"],
    ["/discuss/", "@page/discussion-detail"],
    ["/discussion/", "@page/discussion-detail"],
    ["/article/", "@page/article-detail"],
    ["/training/", "@page/training-detail"],
    ["/record/", "@page/record-detail"],
  ];
  for (const [prefix, shell] of shellFallbacks) {
    if (
      normalizedPath === prefix ||
      normalizedPath.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
    ) {
      if (pages[shell]) return pages[shell];
    }
  }
  return (
    pages[mirrorPageKey(normalizedPath)] ??
    pages["@page/problem-list"] ??
    pages["@page/home"] ??
    Object.values(pages)[0]
  );
}

export function readMirrorPage(pathname, search = "") {
  const relative = resolveMirrorPage(pathname, search);
  if (!relative) {
    throw new Error(`Mirror shell not found for ${pathname}`);
  }
  return fs.readFileSync(path.join(mirrorRoot, relative), "utf8");
}

export function mirrorAssetPath(name) {
  const normalized = String(name).replaceAll("\\", "/");
  if (!normalized || normalized.includes("/../")) return null;
  const fullPath = path.join(mirrorRoot, "assets", path.posix.basename(normalized));
  return fs.existsSync(fullPath) ? fullPath : null;
}

export async function apiRequest(route, options = {}) {
  const response = await fetch(`${apiOrigin}${route}`, {
    ...options,
    headers: {
      accept: "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers,
    },
    signal: AbortSignal.timeout(Number(process.env.API_TIMEOUT_MS ?? 8000)),
    cache: "no-store",
  });

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { message: text };
  }

  if (!response.ok) {
    const message =
      payload?.error?.message ??
      payload?.message ??
      `API 请求失败 (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    error.code = payload?.error?.code ?? "API_ERROR";
    error.requestId = payload?.error?.requestId ?? null;
    throw error;
  }
  return payload;
}

export async function safeApiRequest(route, cookie) {
  try {
    return {
      data: await apiRequest(route, { cookie }),
      error: null,
      status: 200,
      code: null,
    };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "API 暂不可用",
      status: Number(error?.status ?? 503),
      code: error?.code ?? "API_UNAVAILABLE",
    };
  }
}

export async function sessionContext(cookie = "") {
  if (!cookie) return { user: null, csrfToken: null, error: null };
  const result = await safeApiRequest("/api/v1/me", cookie);
  return {
    user: result.data?.user ?? null,
    csrfToken: result.data?.csrfToken ?? null,
    error: result.error,
  };
}

export function jsonEmbed(value) {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}
