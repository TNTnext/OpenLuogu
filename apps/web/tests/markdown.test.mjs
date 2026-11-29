import assert from "node:assert/strict";
import test from "node:test";
import { plainText, renderMarkdown } from "../src/markdown.mjs";

test("Markdown disables raw HTML and external scripts", () => {
  const rendered = renderMarkdown(
    '<script>alert("x")</script>\n\n[文档](https://example.com/path)',
  );
  assert.doesNotMatch(rendered, /<script/i);
  assert.match(rendered, /&lt;script&gt;/);
  assert.match(rendered, /target="_blank"/);
  assert.match(rendered, /rel="nofollow noopener noreferrer"/);
});

test("inline and display math render with KaTeX", () => {
  const rendered = renderMarkdown("设 $a+b$ 为答案。\n\n$$a^2+b^2=c^2$$");
  assert.match(rendered, /katex/);
  assert.match(rendered, /katex-display/);
  assert.match(rendered, /mathnormal">a</);
});

test("plainText strips structural Markdown", () => {
  assert.equal(
    plainText("## 标题\n\n**正文** [链接](https://example.com)"),
    "标题 正文 链接",
  );
});
