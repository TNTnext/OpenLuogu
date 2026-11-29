import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { manifest, mirrorPageKey, resolveMirrorPage } from "../src/data.mjs";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("manifest contains every supplied mirror page and imported asset", () => {
  const current = manifest();
  assert.equal(current.desktopOnly, true);
  assert.equal(Object.keys(current.pages).length, 21);
  assert.ok(Object.keys(current.assets).length >= 100);

  for (const [key, relative] of Object.entries(current.pages)) {
    assert.match(key, /^@page\//);
    assert.ok(fs.existsSync(path.join(appRoot, "mirror", relative)), relative);
  }
});

test("KaTeX fonts are local and every stylesheet reference is servable", () => {
  const assetRoot = path.join(appRoot, "mirror/assets");
  const cssFiles = fs
    .readdirSync(assetRoot)
    .filter((filename) => filename.endsWith(".css"));
  const references = new Set();

  for (const filename of cssFiles) {
    const css = fs.readFileSync(path.join(assetRoot, filename), "utf8");
    for (const match of css.matchAll(
      /url\(\s*["']?(\/__a\/KaTeX_[^"')\s]+)["']?\s*\)/gi,
    )) {
      references.add(match[1].slice("/__a/".length));
    }
    assert.doesNotMatch(
      css,
      /url\(\s*["']?(?!\/__a\/|data:)[^"')\s]*KaTeX_/i,
      filename,
    );
  }

  assert.ok(references.size >= 10);
  for (const filename of references) {
    assert.ok(fs.existsSync(path.join(assetRoot, filename)), filename);
  }
});

test("@page keys and Windows separators resolve deterministically", () => {
  assert.match(resolveMirrorPage("@page/help"), /help\.html$/);
  assert.match(resolveMirrorPage(String.raw`\@page\class`), /class\.html$/);
  assert.match(resolveMirrorPage("/help-center/anything"), /help\.html$/);
  assert.match(resolveMirrorPage("/problem/A1000"), /problem-detail\.html$/);
  assert.equal(mirrorPageKey("/class"), "@page/class");
  assert.equal(mirrorPageKey("/class/algorithms"), "@page/class-detail");
});

test("imported pages are sanitized and desktop only", () => {
  const pageRoot = path.join(appRoot, "mirror/site/pages");
  for (const filename of fs.readdirSync(pageRoot)) {
    const html = fs.readFileSync(path.join(pageRoot, filename), "utf8");
    assert.doesNotMatch(html, /<script\b/i, filename);
    assert.doesNotMatch(html, /(?:www|class|ti|help)\.luogu\.com\.cn/i, filename);
    assert.doesNotMatch(
      html,
      /linlinlearnoi|2431068|all rights reserved/i,
      filename,
    );
  }
});
