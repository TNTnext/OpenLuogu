import assert from "node:assert/strict";
import test from "node:test";
import { load } from "cheerio";
import { renderCustomPage } from "../src/html.mjs";

function render(pathname, content = '<div id="test-content">ready</div>') {
  return load(
    renderCustomPage({
      pathname,
      content,
      title: "测试页",
      context: {
        pathname,
        query: {},
        user: null,
        csrfToken: null,
        apiError: null,
      },
    }),
  );
}

test("custom content replaces the mirror content slot", () => {
  const $ = render("/problem/list");
  assert.equal($("#test-content").text(), "ready");
  assert.equal($(".columba-content-wrap.main-content #test-content").length, 1);
  assert.ok($("body").hasClass("ol-desktop"));
  assert.equal($('script[src^="https://"]').length, 0);
});

test("help shell uses the local OpenLuogu logo and no local new-tab links", () => {
  const $ = render("/help-center");
  assert.equal($(".navbar__logo img").attr("src"), "/assets/logo.svg");
  $('a[href^="/"][target="_blank"]').each((_, element) => {
    assert.fail(`local link opens a new tab: ${$(element).attr("href")}`);
  });
});

test("bootstrap payload escapes characters that can close a script element", () => {
  const $ = render("/", "<p>safe</p>");
  const bootstrap = $("#openluogu-bootstrap").text();
  assert.doesNotMatch(bootstrap, /<\/script/i);
  assert.equal(JSON.parse(bootstrap).version, "0.1.0");
});
