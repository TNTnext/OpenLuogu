import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const appRoot = path.resolve(here, "..");
export const mirrorRoot = path.join(appRoot, "mirror");
export const publicRoot = path.join(appRoot, "public");
export const port = Number(process.env.PORT ?? 3000);
export const host = process.env.HOST ?? "0.0.0.0";
export const apiOrigin = (
  process.env.OPENLUOGU_API_URL ?? "http://127.0.0.1:8080"
).replace(/\/+$/, "");
export const bodyLimitBytes = Number(
  process.env.OPENLUOGU_WEB_BODY_LIMIT ?? 2 * 1024 * 1024,
);

export const languages = [
  ["cpp20", "C++20"],
  ["cpp17", "C++17"],
  ["c11", "C11"],
  ["rust", "Rust"],
  ["go", "Go"],
  ["java21", "Java 21"],
  ["java17", "Java 17"],
  ["python312", "Python 3.12"],
  ["pypy3", "PyPy3"],
  ["node22", "Node.js 22"],
  ["node20", "Node.js 20"],
];

export const mimeTypes = {
  ".avif": "image/avif",
  ".bin": "application/octet-stream",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
