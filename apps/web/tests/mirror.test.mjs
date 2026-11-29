import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { manifest, resolveMirrorPage } from "../src/data.mjs";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("manifest contains every desktop shell and imported asset", () => {
  const current = manifest();
  assert.equal(current.desktopOnly, true);
  assert.ok(Object.keys(current.pages).length >= 14);
  assert.ok(Object.keys(current.assets).length >= 40);

  for (const [key, relative] of Object.entries(current.pages)) {
    assert.match(key, /^@shell\//);
    assert.ok(fs.existsSync(path.join(appRoot, "mirror", relative)), relative);
  }
});

test("@shell paths and Windows separators resolve deterministically", () => {
  assert.match(resolveMirrorPage("@shell/help"), /help\.html$/);
  assert.match(resolveMirrorPage(String.raw`\@shell\class`), /class\.html$/);
  assert.match(resolveMirrorPage("/help-center/anything"), /help\.html$/);
  assert.match(resolveMirrorPage("/problem/A1000"), /problem-detail\.html$/);
});

test("imported shells are sanitized and desktop only", () => {
  const shellRoot = path.join(appRoot, "mirror/site/shells");
  for (const filename of fs.readdirSync(shellRoot)) {
    const html = fs.readFileSync(path.join(shellRoot, filename), "utf8");
    assert.doesNotMatch(html, /<script\b/i, filename);
    assert.doesNotMatch(html, /(?:www|class|ti|help)\.luogu\.com\.cn/i, filename);
    assert.doesNotMatch(html, /linlinlearnoi|2431068|all rights reserved/i, filename);
  }
});
