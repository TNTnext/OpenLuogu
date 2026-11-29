import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(appRoot, "../..");
const output = path.join(repoRoot, "docs", "assets");
const envFile = path.join(repoRoot, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL?.replace(/\/+$/, "") ??
  "http://127.0.0.1:3000";
const adminAccount =
  process.env.OPENLUOGU_ADMIN_USERNAME ?? process.env.ADMIN_USERNAME;
const adminPassword =
  process.env.OPENLUOGU_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD;
const browserChannel = process.env.PLAYWRIGHT_BROWSER_CHANNEL?.trim();

fs.mkdirSync(output, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  ...(browserChannel ? { channel: browserChannel } : {}),
});
const context = await browser.newContext({
  baseURL,
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: "light",
  locale: "zh-CN",
  timezoneId: "Asia/Shanghai",
  reducedMotion: "reduce",
});
const page = await context.newPage();

async function capture(route, filename, fullPage = false) {
  const response = await page.goto(route, { waitUntil: "networkidle" });
  if (!response?.ok()) {
    throw new Error(`${route} returned HTTP ${response?.status() ?? "unknown"}`);
  }
  await page.screenshot({
    path: path.join(output, filename),
    fullPage,
    animations: "disabled",
  });
  console.log(`${route} -> docs/assets/${filename}`);
}

await capture("/", "openluogu-preview.png");
await capture("/problem/A1000", "openluogu-preview-problem.png", true);

if (adminAccount && adminPassword) {
  const response = await context.request.post("/api/v1/auth/login", {
    data: { account: adminAccount, password: adminPassword },
  });
  if (!response.ok()) {
    throw new Error(`admin login failed with HTTP ${response.status()}`);
  }
  await capture("/admin", "openluogu-preview-admin.png", true);
}

await browser.close();
