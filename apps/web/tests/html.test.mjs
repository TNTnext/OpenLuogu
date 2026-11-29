import assert from "node:assert/strict";
import test from "node:test";
import { load } from "cheerio";
import { renderMirrorPage } from "../src/html.mjs";

function render(pathname, pageKey, data = {}) {
  return load(
    renderMirrorPage({
      pathname,
      pageKey,
      data,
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

test("problem list keeps the supplied mirror table structure", () => {
  const $ = render("/problem/list", "@page/problem-list", {
    problems: {
      items: [
        {
          slug: "A1000",
          title: "测试题目",
          difficulty: 3,
          tags: ["模拟"],
          acceptanceRate: 0.625,
        },
      ],
    },
  });
  assert.equal($(".list-wrap.table.border").length, 1);
  assert.equal($(".header-container.pid").length, 1);
  assert.match($(".row-wrap > .row").first().text(), /A1000/);
  assert.equal($(".ol-list-layout, .ol-page-intro, .ol-table-card").length, 0);
  assert.ok($("body").hasClass("ol-desktop"));
  assert.equal($('script[src^="https://"]').length, 0);
});

test("problem detail keeps the mirror statement and sample DOM", () => {
  const $ = render("/problem/A1000", "@page/problem-detail", {
    problem: {
      slug: "A1000",
      title: "A+B Problem",
      difficulty: 1,
      statementMd: "输入两个整数，输出它们的和。",
      inputMd: "两个整数。",
      outputMd: "一个整数。",
      samples: [{ input: "1 2", output: "3" }],
      timeLimitMs: 1000,
      memoryLimitMb: 128,
      submissionCount: 4,
      acceptedCount: 2,
    },
  });
  assert.equal($(".sidebar-container.reverse.layout").length, 1);
  assert.equal($(".l-card.problem").length, 1);
  assert.equal($(".io-sample .io-sample-block").length, 2);
  assert.match($(".l-card.problem").text(), /输入两个整数/);
  assert.match($(".header-card .title").text(), /A1000 A\+B Problem/);
  assert.equal(
    $('.breadcrumb a[aria-current="page"]').text().trim(),
    "A1000",
  );
  assert.match($(".header-card .stat").text(), /1\.00s/);
  assert.match($(".header-card .stat").text(), /128\.00MB/);
  assert.equal($("[data-submit-form]").length, 0);
  assert.equal($('.entry[data-problem-tab="submit"]').length, 1);
  assert.equal($(".ol-submit-panel").attr("hidden"), "hidden");
});

test("community and contest pages preserve mirror card classes", () => {
  const discussions = render("/discuss", "@page/discussion-list", {
    discussions: {
      items: [
        {
          id: "019b0000-0000-7000-8000-000000000001",
          title: "测试讨论",
          category: "站务版",
          replyCount: 2,
          createdAt: "2026-11-29T08:00:00Z",
        },
      ],
    },
  });
  assert.ok(discussions(".row-wrap > .row > .l-card").length >= 1);

  const contests = render("/contest/list", "@page/contest-list", {
    contests: {
      items: [
        {
          slug: "round-1",
          title: "测试比赛",
          kind: "icpc",
          status: "upcoming",
          startsAt: "2026-11-29T08:00:00Z",
          endsAt: "2026-11-29T11:00:00Z",
          participantCount: 12,
        },
      ],
    },
  });
  assert.ok(contests(".contest-card").length >= 1);
  assert.equal(contests(".ol-contest-row").length, 0);
});

test("bootstrap payload escapes characters that can close a script element", () => {
  const $ = render("/", "@page/home", {});
  const bootstrap = $("#openluogu-bootstrap").text();
  assert.doesNotMatch(bootstrap, /<\/script/i);
  assert.equal(JSON.parse(bootstrap).version, "0.1.0");
});
