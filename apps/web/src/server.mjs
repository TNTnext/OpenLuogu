import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  apiOrigin,
  bodyLimitBytes,
  host,
  mimeTypes,
  mirrorRoot,
  port,
  publicRoot,
} from "./config.mjs";
import {
  mirrorAssetPath,
  mirrorPageKey,
  safeApiRequest,
  sessionContext,
} from "./data.mjs";
import { renderMirrorPage } from "./html.mjs";
import { canonicalPath } from "./routes.mjs";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-7][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const assetPrefix = "/__a/";
const publicPrefix = "/assets/";
const apiTimeoutMs = Number(process.env.API_TIMEOUT_MS ?? 8000);

const securityHeaders = {
  "content-security-policy":
    "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; " +
    "img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; " +
    "script-src 'self'; connect-src 'self'; object-src 'none'",
  "cross-origin-opener-policy": "same-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=(), payment=()",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};

function send(res, status, body, headers = {}, method = "GET") {
  if (res.headersSent) return;
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    ...securityHeaders,
    "content-length": payload.length,
    ...headers,
  });
  if (method === "HEAD") {
    res.end();
  } else {
    res.end(payload);
  }
}

function sendHtml(req, res, status, html) {
  send(
    res,
    status,
    html,
    {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-request-id": res.locals?.requestId ?? randomUUID(),
    },
    req.method,
  );
}

function sendJson(req, res, status, payload, headers = {}) {
  send(
    res,
    status,
    JSON.stringify(payload),
    {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
    req.method,
  );
}

function serveFile(req, res, filename, cacheControl) {
  let stat;
  try {
    stat = fs.statSync(filename);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const extension = path.extname(filename).toLowerCase();
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers["if-none-match"] === etag) {
    send(
      res,
      304,
      "",
      {
        etag,
        "cache-control": cacheControl,
      },
      req.method,
    );
    return true;
  }
  const body = req.method === "HEAD" ? "" : fs.readFileSync(filename);
  send(
    res,
    200,
    body,
    {
      "content-type": mimeTypes[extension] ?? "application/octet-stream",
      "cache-control": cacheControl,
      etag,
    },
    req.method,
  );
  return true;
}

function safeResolve(root, relative) {
  const decoded = decodeURIComponent(relative).replaceAll("\\", "/");
  if (!decoded || decoded.includes("\0") || decoded.includes("../")) return null;
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(root, decoded);
  return resolved === resolvedRoot || resolved.startsWith(`${resolvedRoot}${path.sep}`)
    ? resolved
    : null;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > bodyLimitBytes) {
      const error = new Error("请求体超过大小限制");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function proxyApi(req, res, url) {
  const body = ["GET", "HEAD"].includes(req.method ?? "GET")
    ? undefined
    : await readBody(req);
  const headers = new Headers({ accept: req.headers.accept ?? "application/json" });
  for (const name of [
    "content-type",
    "cookie",
    "user-agent",
    "x-csrf-token",
    "idempotency-key",
  ]) {
    const value = req.headers[name];
    if (typeof value === "string" && value) headers.set(name, value);
  }
  const forwardedFor = req.socket.remoteAddress;
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);

  let response;
  try {
    response = await fetch(`${apiOrigin}${url.pathname}${url.search}`, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(apiTimeoutMs),
    });
  } catch (error) {
    const timeout = error?.name === "TimeoutError";
    sendJson(req, res, timeout ? 504 : 502, {
      error: {
        code: timeout ? "API_TIMEOUT" : "API_UNAVAILABLE",
        message: timeout ? "Rust API 响应超时" : "Rust API 暂不可用",
        requestId: res.locals?.requestId ?? randomUUID(),
      },
    });
    return;
  }

  const responseHeaders = {
    "content-type":
      response.headers.get("content-type") ?? "application/json; charset=utf-8",
    "cache-control": "no-store",
  };
  for (const name of ["location", "etag", "last-modified"]) {
    const value = response.headers.get(name);
    if (value) responseHeaders[name] = value;
  }
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];
  if (cookies.length) responseHeaders["set-cookie"] = cookies;
  const responseBody = Buffer.from(await response.arrayBuffer());
  send(res, response.status, responseBody, responseHeaders, req.method);
}

function queryObject(searchParams) {
  return Object.fromEntries(searchParams.entries());
}

function firstError(...results) {
  return results.find((result) => result?.error)?.error ?? null;
}

function safeNext(value, fallback = "/") {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
    ? value
    : fallback;
}

function contextWith(query, session, extra = {}) {
  return {
    query,
    user: session.user,
    csrfToken: session.csrfToken,
    apiError: session.error,
    ...extra,
  };
}

const pageTitles = {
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

function pageResult(pageKey, data, query, session, extra = {}) {
  const {
    status = 200,
    pending = false,
    recordId = null,
    title = pageTitles[pageKey] ?? "OpenLuogu",
  } = extra;
  return {
    pageKey,
    data,
    title,
    status,
    pending,
    context: contextWith(query, session, { pending, recordId }),
  };
}

async function loadPage(url, cookie) {
  const pathname = canonicalPath(url.pathname);
  const query = queryObject(url.searchParams);
  const session = await sessionContext(cookie);
  const pageError = session.error ? `Rust API：${session.error}` : null;

  if (pathname === "/") {
    const [problems, contests, discussions, articles, trainings, courses] =
      await Promise.all([
        safeApiRequest("/api/v1/problems?limit=6", cookie),
        safeApiRequest("/api/v1/contests", cookie),
        safeApiRequest("/api/v1/discussions", cookie),
        safeApiRequest("/api/v1/articles", cookie),
        safeApiRequest("/api/v1/trainings", cookie),
        safeApiRequest("/api/v1/courses", cookie),
      ]);
    return pageResult(
      "@page/home",
      {
        problems: problems.data,
        contests: contests.data,
        discussions: discussions.data,
        articles: articles.data,
        trainings: trainings.data,
        courses: courses.data,
        user: session.user,
        error:
          firstError(
            problems,
            contests,
            discussions,
            articles,
            trainings,
            courses,
          ) ?? pageError,
      },
      query,
      session,
    );
  }

  if (pathname === "/problem/list" || pathname === "/ti") {
    const search = new URLSearchParams({ limit: "100" });
    if (query.q) search.set("q", query.q);
    if (query.difficulty) search.set("difficulty", query.difficulty);
    const result = await safeApiRequest(`/api/v1/problems?${search}`, cookie);
    return pageResult(
      "@page/problem-list",
      {
        problems: result.data,
        query,
        error: result.error ?? pageError,
        quiz: pathname === "/ti",
      },
      query,
      session,
    );
  }

  const problemMatch = pathname.match(/^\/problem\/([^/]+)$/);
  if (problemMatch && problemMatch[1] !== "list") {
    let slug;
    try {
      slug = decodeURIComponent(problemMatch[1]);
    } catch {
      return null;
    }
    const result = await safeApiRequest(
      `/api/v1/problems/${encodeURIComponent(slug)}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/problem-detail",
      {
        problem: result.data,
        error: result.error ?? pageError,
        user: session.user,
      },
      query,
      session,
    );
  }

  if (pathname === "/record/list") {
    const search = new URLSearchParams();
    if (query.problem) search.set("problem", query.problem);
    if (session.user) {
      const result = await safeApiRequest(
        `/api/v1/submissions?${search}`,
        cookie,
      );
      return pageResult(
        "@page/record-list",
        {
          records: result.data,
          error: result.error ?? pageError,
          user: session.user,
          query,
        },
        query,
        session,
      );
    }
    return pageResult(
      "@page/record-list",
      { records: null, user: null, query },
      query,
      session,
    );
  }

  const recordMatch = pathname.match(/^\/record\/([^/]+)$/);
  if (recordMatch) {
    if (!uuidPattern.test(recordMatch[1])) return null;
    const result = await safeApiRequest(
      `/api/v1/submissions/${recordMatch[1]}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/record-detail",
      { record: result.data, error: result.error ?? pageError },
      query,
      session,
      {
        recordId: recordMatch[1],
        pending: ["queued", "judging", "compiling", "running"].includes(
          result.data?.status,
        ),
      },
    );
  }

  if (pathname === "/contest/list") {
    const result = await safeApiRequest("/api/v1/contests", cookie);
    return pageResult(
      "@page/contest-list",
      { contests: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const contestMatch = pathname.match(/^\/contest\/([^/]+)(?:\/ranking)?$/);
  if (contestMatch) {
    const result = await safeApiRequest(
      `/api/v1/contests/${encodeURIComponent(contestMatch[1])}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/contest-detail",
      { contest: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  if (pathname === "/discuss") {
    const result = await safeApiRequest("/api/v1/discussions", cookie);
    return pageResult(
      "@page/discussion-list",
      { discussions: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const discussionMatch = pathname.match(/^\/discuss\/([^/]+)$/);
  if (discussionMatch) {
    if (!uuidPattern.test(discussionMatch[1])) return null;
    const result = await safeApiRequest(
      `/api/v1/discussions/${discussionMatch[1]}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/discussion-detail",
      {
        discussion: result.data,
        error: result.error ?? pageError,
        user: session.user,
      },
      query,
      session,
    );
  }

  if (pathname === "/article") {
    const result = await safeApiRequest("/api/v1/articles", cookie);
    return pageResult(
      "@page/article-list",
      { articles: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const articleMatch = pathname.match(/^\/article\/([^/]+)$/);
  if (articleMatch) {
    const result = await safeApiRequest(
      `/api/v1/articles/${encodeURIComponent(articleMatch[1])}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/article-detail",
      { article: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  if (pathname === "/training/list") {
    const result = await safeApiRequest("/api/v1/trainings", cookie);
    return pageResult(
      "@page/training-list",
      { trainings: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const trainingMatch = pathname.match(/^\/training\/([^/]+)$/);
  if (trainingMatch) {
    const result = await safeApiRequest(
      `/api/v1/trainings/${encodeURIComponent(trainingMatch[1])}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/training-detail",
      { training: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  if (pathname === "/class") {
    const result = await safeApiRequest("/api/v1/courses", cookie);
    return pageResult(
      "@page/class",
      { courses: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const courseMatch = pathname.match(/^\/class\/([^/]+)$/);
  if (courseMatch) {
    const result = await safeApiRequest(
      `/api/v1/courses/${encodeURIComponent(courseMatch[1])}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/class-detail",
      { course: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  if (pathname === "/help-center") {
    const result = await safeApiRequest("/api/v1/help/articles", cookie);
    return pageResult(
      "@page/help",
      { helpArticles: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  const helpMatch = pathname.match(/^\/help-center\/([^/]+)$/);
  if (helpMatch) {
    const result = await safeApiRequest(
      `/api/v1/help/articles/${encodeURIComponent(helpMatch[1])}`,
      cookie,
    );
    if (!result.data && result.status === 404) return null;
    return pageResult(
      "@page/help",
      { helpArticle: result.data, error: result.error ?? pageError },
      query,
      session,
    );
  }

  if (pathname === "/login" || pathname === "/register") {
    const mode = pathname === "/login" ? "login" : "register";
    return pageResult(
      "@page/auth",
      { mode, next: safeNext(query.next, "/"), user: session.user },
      query,
      session,
      { title: mode === "login" ? "登录" : "注册" },
    );
  }

  if (pathname === "/user") {
    return pageResult(
      "@page/user",
      { user: session.user },
      query,
      session,
    );
  }

  if (pathname === "/ticket") {
    return pageResult(
      "@page/ticket",
      { user: session.user, error: pageError },
      query,
      session,
    );
  }

  if (pathname === "/api") {
    return pageResult(
      "@page/api",
      { api: true, user: session.user, error: pageError },
      query,
      session,
    );
  }

  if (pathname === "/admin") {
    if (!session.user) {
      return pageResult(
        "@page/admin",
        { stats: null, users: null, user: null, error: "需要登录管理员账号" },
        query,
        session,
        { status: 403 },
      );
    }
    if (session.user.role !== "admin") {
      return pageResult(
        "@page/admin",
        {
          stats: null,
          users: null,
          user: session.user,
          error: "当前账号没有管理员权限",
        },
        query,
        session,
        { status: 403 },
      );
    }
    const [stats, users] = await Promise.all([
      safeApiRequest("/api/v1/admin/stats", cookie),
      safeApiRequest("/api/v1/admin/users", cookie),
    ]);
    return pageResult(
      "@page/admin",
      {
        stats: stats.data,
        users: users.data,
        error: firstError(stats, users) ?? pageError,
        user: session.user,
      },
      query,
      session,
    );
  }

  return null;
}

async function handleRequest(req, res) {
  res.locals = { requestId: req.headers["x-request-id"] || randomUUID() };
  let url;
  try {
    url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  } catch {
    sendJson(req, res, 400, {
      error: { code: "BAD_REQUEST", message: "无效的请求地址" },
    });
    return;
  }

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/health/")) {
    await proxyApi(req, res, url);
    return;
  }

  if (!["GET", "HEAD"].includes(req.method ?? "GET")) {
    sendJson(req, res, 405, {
      error: { code: "METHOD_NOT_ALLOWED", message: "不支持该请求方法" },
    });
    return;
  }

  if (url.pathname.startsWith(assetPrefix)) {
    const name = url.pathname.slice(assetPrefix.length);
    const filename = mirrorAssetPath(name);
    if (
      !filename ||
      !serveFile(req, res, filename, "public, max-age=31536000, immutable")
    ) {
      send(res, 404, "Not found", {
        "content-type": "text/plain; charset=utf-8",
      });
    }
    return;
  }

  if (url.pathname.startsWith(publicPrefix)) {
    const relative = url.pathname.slice(publicPrefix.length);
    const filename = safeResolve(publicRoot, relative);
    if (!filename || !serveFile(req, res, filename, "public, max-age=3600")) {
      send(res, 404, "Not found", {
        "content-type": "text/plain; charset=utf-8",
      });
    }
    return;
  }

  if (url.pathname === "/favicon.ico") {
    serveFile(
      req,
      res,
      path.join(publicRoot, "favicon.svg"),
      "public, max-age=86400",
    );
    return;
  }

  const cookie = req.headers.cookie ?? "";
  const page = await loadPage(url, cookie);
  if (!page) {
    const session = await sessionContext(cookie);
    const pathname = canonicalPath(url.pathname);
    const html = renderMirrorPage({
      pathname,
      pageKey: mirrorPageKey(pathname),
      data: {
        error: `页面不存在：${pathname}`,
        problems: null,
        contests: null,
        discussions: null,
        articles: null,
        trainings: null,
        courses: null,
      },
      context: contextWith(queryObject(url.searchParams), session),
      title: "页面不存在",
    });
    sendHtml(req, res, 404, html);
    return;
  }
  const html = renderMirrorPage({
    pathname: canonicalPath(url.pathname),
    pageKey: page.pageKey,
    data: page.data,
    context: page.context,
    title: page.title,
    pending: page.pending,
  });
  sendHtml(req, res, page.status ?? 200, html);
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    const status = Number(error?.status ?? 500);
    console.error(
      JSON.stringify({
        level: "error",
        requestId: res.locals?.requestId,
        method: req.method,
        url: req.url,
        status,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    if (!res.headersSent) {
      sendJson(req, res, status, {
        error: {
          code: status === 413 ? "PAYLOAD_TOO_LARGE" : "INTERNAL_ERROR",
          message:
            status === 413 ? "请求体超过大小限制" : "Web 服务暂时不可用",
          requestId: res.locals?.requestId ?? randomUUID(),
        },
      });
    }
  });
});

server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;

server.listen(port, host, () => {
  console.log(
    JSON.stringify({
      level: "info",
      service: "openluogu-web",
      event: "listening",
      host,
      port,
      apiOrigin,
      mirrorRoot,
    }),
  );
});

function shutdown(signal) {
  console.log(
    JSON.stringify({ level: "info", service: "openluogu-web", event: "shutdown", signal }),
  );
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
