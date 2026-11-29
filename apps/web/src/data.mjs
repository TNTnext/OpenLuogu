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

export function resolveMirrorPage(pathname, search = "") {
  const pages = manifest().pages;
  let normalizedPath =
    String(pathname).replaceAll("\\", "/").replace(/\/+$/, "") || "/";
  if (normalizedPath.startsWith("/@shell/")) {
    normalizedPath = normalizedPath.slice(1);
  }

  if (normalizedPath.startsWith("@shell/")) {
    return (
      pages[normalizedPath] ??
      pages["@shell/problem-list"] ??
      Object.values(pages)[0]
    );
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
    ["/help-center", "@shell/help"],
    ["/class", "@shell/class"],
    ["/problem/", "@shell/problem-detail"],
    ["/contest/", "@shell/contest-detail"],
    ["/discuss/", "@shell/discussion-detail"],
    ["/discussion/", "@shell/discussion-detail"],
    ["/article/", "@shell/article-detail"],
    ["/training/", "@shell/training-list"],
    ["/record/", "@shell/record-list"],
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
    pages["@shell/problem-list"] ??
    pages["/"] ??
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
