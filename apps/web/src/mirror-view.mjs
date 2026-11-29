import { languages } from "./config.mjs";
import { plainText, renderMarkdown } from "./markdown.mjs";

const difficultyMeta = [
  ["入门", "pink"],
  ["普及−", "orange"],
  ["普及", "gold"],
  ["普及+/提高−", "green"],
  ["提高", "cyan"],
  ["提高+/省选−", "blue"],
  ["省选/NOI−", "purple"],
];

function difficulty(value) {
  return difficultyMeta[
    Math.max(0, Math.min(difficultyMeta.length - 1, Number(value || 1) - 1))
  ];
}

function create($, tag, attributes = {}) {
  const node = $(`<${tag}>`);
  for (const [name, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    node.attr(name, value === true ? "" : String(value));
  }
  return node;
}

function formatDate(value, withTime = true) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(date);
}

function timeAttributes(date, target) {
  if (!date) return target;
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return target;
  return target.attr("datetime", value.toISOString()).attr("title", formatDate(date));
}

function setText(root, selector, value, fallback = "—") {
  const node =
    typeof root?.find === "function"
      ? root.find(selector).first()
      : root(selector).first();
  if (node.length) node.text(value == null || value === "" ? fallback : String(value));
}

function setHref(root, selector, href) {
  const node = root.find(selector).first();
  if (node.length && href) node.attr("href", href);
}

function setMirrorBreadcrumb($, label, href) {
  const current = $('.breadcrumb a[aria-current="page"]').first();
  if (!current.length) return;
  current
    .text(label)
    .attr("href", href)
    .attr("aria-current", "page");
}

function formatLimit(milliseconds) {
  if (!Number.isFinite(Number(milliseconds)) || Number(milliseconds) <= 0) {
    return "—";
  }
  return `${(Number(milliseconds) / 1000).toFixed(2)}s`;
}

function formatMemory(megabytes) {
  if (!Number.isFinite(Number(megabytes)) || Number(megabytes) <= 0) {
    return "—";
  }
  return `${Number(megabytes).toFixed(2)}MB`;
}

function appendError($, error) {
  if (!error) return;
  const target = $("main").first();
  if (!target.length) return;
  target.prepend(
    create($, "div", {
      class: "l-card",
      "data-openluogu-notice": "",
      style: "margin: 0 0 16px; padding: 14px 18px; color: #ad4e00;",
    }).text(`数据服务提示：${error}`),
  );
}

function emptyRow($, template, message) {
  const row = template.clone();
  row.find("a").removeAttr("href");
  row.find(".pid").text("");
  row.find(".title").text(message);
  row.find(".tag").empty();
  row.find(".difficulty").empty();
  row.find(".progress").empty();
  if (row.find(".status").length) row.find(".status").text("—");
  return row;
}

function patchProblemList($, { problems, query = {}, error }) {
  appendError($, error);
  const table = $(".columba-content-wrap .list-wrap.table.border").first();
  const wrap = table.find(".row-wrap").first();
  const template = wrap.children(".row").first().clone();
  const items = problems?.items ?? [];
  wrap.empty();

  if (!items.length) {
    wrap.append(emptyRow($, template, "没有找到符合条件的题目"));
  }

  for (const problem of items) {
    const row = template.clone();
    const [label, color] = difficulty(problem.difficulty);
    row.find(".pid").text(problem.slug).attr("title", problem.slug);
    row
      .find(".title a")
      .text(problem.title)
      .attr("title", problem.title)
      .attr("href", `/problem/${encodeURIComponent(problem.slug)}`);
    row
      .find(".status a")
      .attr("href", `/record/list?problem=${encodeURIComponent(problem.slug)}`)
      .removeAttr("aria-disabled");
    row.find(".tag .tags").text((problem.tags ?? []).join(" · "));
    row
      .find(".difficulty")
      .text(label)
      .attr("data-difficulty", String(problem.difficulty ?? 1));
    row
      .find(".difficulty > span > span")
      .attr(
        "style",
        `--l-tag--background: rgb(var(--lcolor-${color}-3)); border-color: color-mix(in srgb, rgb(var(--lcolor-${color}-3)) 80%, rgb(var(--lcolor--shadow))); --l-tag--foreground: var(--lcolor--foreground-${color}-3, #fff);`,
      );
    const rate =
      problem.acceptanceRate == null
        ? null
        : Math.max(0, Math.min(100, Number(problem.acceptanceRate) * 100));
    row
      .find(".progress-frame")
      .attr("title", rate == null ? "暂无通过率" : `通过率 ${rate.toFixed(1)}%`);
    row
      .find(".progress .square")
      .attr("style", `width: ${rate ?? 0}%; background-color: rgb(52, 152, 219);`);
    wrap.append(row);
  }

  const keyword = table.closest(".columba-content-wrap").find(".search-row input").first();
  keyword.attr("name", "q").attr("value", query.q ?? "").attr("data-list-search", "");
  table
    .closest(".columba-content-wrap")
    .find(".search-row input, .toolbar input")
    .attr("data-list-search", "");
  setText($, ".columba-content-wrap .toolbar-left", `共 ${items.length} 道公开题`);
}

function markdownBlock($, root, title, source) {
  const heading = root.find("h2.lfe-h2").first().clone();
  const marked = root.find(".lfe-marked-wrap").first().clone();
  heading.text(title);
  marked.find(".lfe-marked").html(renderMarkdown(source ?? ""));
  root.append(heading, marked);
}

function setInfoRow($, root, label, value) {
  root.find(".l-flex-info-row").each((_, element) => {
    const row = $(element);
    if (row.children("span").first().text().trim() !== label) return;
    const target = row.children("span").eq(1);
    if (target.length) target.text(value);
    else row.contents().last().replaceWith(value);
  });
}

function patchProblemDetail($, { problem, user, error }) {
  appendError($, error);
  const main = $(".columba-content-wrap .main").first();
  const statement = main.children(".l-card.problem").first();
  const problemHref = problem
    ? `/problem/${encodeURIComponent(problem.slug)}`
    : $(".breadcrumb a[aria-current='page']").attr("href") || "/problem/list";
  const headerTitle = problem
    ? `${problem.slug} ${problem.title}`
    : error || "题目暂时不可用";
  $(".header-card .title").first().text(headerTitle);
  setMirrorBreadcrumb($, problem?.slug ?? "题目", problemHref);

  if (!problem) {
    statement.empty().append(
      create($, "h2", { class: "lfe-h2" }).text(error ?? "题目暂时不可用"),
    );
    return;
  }

  const headingTemplate = statement.find("h2.lfe-h2").first().clone();
  const markedTemplate = statement.find(".lfe-marked-wrap").first().clone();
  const sampleTemplate = $(".io-sample .io-sample-block").first().clone();
  statement.empty();
  for (const [title, source] of [
    ["题目描述", problem.statementMd],
    ["输入格式", problem.inputMd],
    ["输出格式", problem.outputMd],
  ]) {
    const heading = headingTemplate.clone().text(title);
    const marked = markedTemplate.clone();
    marked.find(".lfe-marked").html(renderMarkdown(source ?? ""));
    statement.append(heading, marked);
  }
  if (problem.hintMd) {
    const heading = headingTemplate.clone().text("提示");
    const marked = markedTemplate.clone();
    marked.find(".lfe-marked").html(renderMarkdown(problem.hintMd));
    statement.append(heading, marked);
  }
  statement.append(headingTemplate.clone().text("样例"));
  const samples = create($, "div", { class: "io-sample" });
  for (const [index, sample] of (problem.samples ?? []).entries()) {
    for (const [label, key] of [
      ["输入", "input"],
      ["输出", "output"],
    ]) {
      const block = sampleTemplate.clone();
      block.find(".lfe-caption b").text(`${label} #${index + 1}`);
      block.find(".lfe-code").text(sample[key] ?? "");
      block.find("button").attr("data-copy-sample", "");
      samples.append(block);
    }
    if (sample.explanationMd) {
      const marked = markedTemplate.clone();
      marked.find(".lfe-marked").html(renderMarkdown(sample.explanationMd));
      samples.append(marked);
    }
  }
  if (!samples.children().length) {
    samples.append(
      create($, "p", { class: "lfe-caption" }).text("本题暂未配置公开样例。"),
    );
  }
  statement.append(samples);

  const side = $(".columba-content-wrap .side").first();
  setInfoRow($, side, "题目编号", problem.slug);
  setInfoRow(
    $,
    side,
    "难度",
    difficulty(problem.difficulty)[0],
  );
  setInfoRow(
    $,
    side,
    "历史分数",
    problem.accepted ? "已通过" : problem.attempted ? "尝试过" : "暂无",
  );
  const difficultyIndex = Math.max(
    1,
    Math.min(7, Number(problem.difficulty) || 1),
  );
  const difficultyLink = side
    .find(".l-flex-info-row")
    .filter((_, element) => $(element).children("span").first().text().trim() === "难度")
    .find("a")
    .first();
  difficultyLink.attr("href", `/problem/list?difficulty=${difficultyIndex}`);
  side
    .find('a[href*="/record/list?pid="]')
    .attr(
      "href",
      `/record/list?problem=${encodeURIComponent(problem.slug)}`,
    );
  side
    .find('a[href*="/ticket?"]')
    .attr("href", `/ticket?type=problem.general&related=${encodeURIComponent(problem.slug)}`);
  side
    .find('a[href*="/discuss?forum="]')
    .attr("href", `/discuss?forum=${encodeURIComponent(problem.slug)}`);

  $('.header-card .stat .field').each((_, element) => {
    const field = $(element);
    const name = field.find(".name").text().trim();
    let value = null;
    if (name === "提交") value = problem.submissionCount ?? "—";
    if (name === "通过") value = problem.acceptedCount ?? "—";
    if (name === "时间限制") value = formatLimit(problem.timeLimitMs);
    if (name === "内存限制") value = formatMemory(problem.memoryLimitMb);
    if (value != null) field.find(".value").text(String(value));
  });

  $('a[href*="/problem/solution/"], .header-card a[href*="/problem/P"]').each(
    (_, element) => {
      const link = $(element);
      if (link.attr("href")?.includes("/problem/solution/")) {
        link.attr("href", `/problem/${encodeURIComponent(problem.slug)}#solutions`);
      }
    },
  );
  $('a[href*="/problem/P1001"], a[href*="/problem/P1000"], a[href*="/problem/P1421"]').each(
    (_, element) => {
      $(element).attr("href", `/problem/${encodeURIComponent(problem.slug)}`);
    },
  );

  const submit = create($, "section", {
    class: "l-card ol-submit-panel",
    id: "submit",
    "data-problem-panel": "submit",
    hidden: "hidden",
  });
  submit.append(create($, "h2", { class: "lfe-h2" }).text("提交代码"));
  if (user) {
    const form = create($, "form", {
      "data-submit-form": "",
      "data-problem": problem.slug,
      class: "l-form-layout",
      style: "display: block;",
    });
    const select = create($, "select", {
      name: "language",
      "aria-label": "编程语言",
    });
    for (const [id, name] of languages) {
      select.append(
        create($, "option", {
          value: id,
          ...(id === "cpp20" ? { selected: "selected" } : {}),
        })
          .text(name),
      );
    }
    form.append(
      create($, "div", {
        class: "row",
        style: "display: flex; gap: 10px; margin-bottom: 12px;",
      }).append(
        select,
        create($, "button", {
          type: "button",
          class: "lform-size-middle",
          "data-editor-template": "cpp20",
        }).text("插入 C++ 模板"),
        create($, "button", {
          type: "button",
          class: "lform-size-middle",
          "data-editor-template": "python312",
        }).text("插入 Python 模板"),
      ),
      create($, "textarea", {
        name: "sourceCode",
        spellcheck: "false",
        "aria-label": "源代码",
        placeholder: "在此粘贴或输入代码…",
        class: "lfe-code",
        style:
          "display:block;width:100%;min-height:360px;resize:vertical;white-space:pre;tab-size:4;",
      }),
      create($, "div", {
        class: "row",
        style: "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;",
      }).append(
        create($, "span", {
          class: "lfe-caption",
          "data-form-message": "",
          role: "status",
          "aria-live": "polite",
        }),
        create($, "button", {
          type: "submit",
          class: "solid lform-size-middle",
        }).text("提交评测"),
      ),
    );
    submit.append(form);
  } else {
    const next = encodeURIComponent(`/problem/${problem.slug}`);
    submit.append(
      create($, "p", { class: "lfe-caption" }).append(
        create($, "a", { href: `/login?next=${next}` }).text("登录"),
        documentlessText(" 后即可提交代码。"),
      ),
    );
  }
  main.append(submit);

  const description = statement;
  description.attr("data-problem-panel", "description");
  $(".header-card .menu .items").attr("role", "tablist");
  $(".header-card .menu .entry").each((_, element) => {
    const entry = $(element);
    const label = entry.text().trim();
    const panel = label === "提交答案" ? "submit" : "description";
    entry
      .attr("role", "tab")
      .attr("tabindex", label === "题目描述" ? "0" : "-1")
      .attr("data-problem-tab", panel)
      .attr("aria-controls", panel)
      .attr("aria-selected", label === "题目描述" ? "true" : "false")
      .toggleClass("selected", label === "题目描述");
  });
}

function documentlessText(value) {
  return value;
}

function patchContestList($, { contests, error }) {
  appendError($, error);
  const wrap = $(".columba-content-wrap .row-wrap").first();
  const template = wrap.children(".row").first().clone();
  const items = contests?.items ?? [];
  wrap.empty();
  if (!items.length) wrap.append(template.text("暂无比赛"));
  for (const contest of items) {
    const row = template.clone();
    row.find(".contest-card .name").text(contest.title).attr("href", `/contest/${contest.slug}`);
    row.find(".left-status .icon-status").attr("title", contest.status);
    row.find(".contest-type-block .tag").first().text(String(contest.kind).toUpperCase());
    row.find(".contest-type-block .tag").eq(1).text(contest.status);
    const times = row.find(".info-row time");
    timeAttributes(contest.startsAt, times.eq(0));
    timeAttributes(contest.endsAt, times.eq(1));
    times.eq(0).text(formatDate(contest.startsAt));
    times.eq(1).text(formatDate(contest.endsAt));
    row.find(".provider-display").contents().filter((_, node) => node.type === "text").remove();
    row.find(".provider-display a, .provider-display span").first().text("OpenLuogu官方团队");
    row.find(".count").text(`${contest.participantCount ?? 0} 人参加`);
    wrap.append(row);
  }
  setText($, ".filter-result-count .number", String(items.length));
}

function patchContestDetail($, { contest, error }) {
  appendError($, error);
  const main = $(".columba-content-wrap .main").first();
  if (!contest) {
    main.empty().append(
      create($, "h2", { class: "lfe-h2" }).text(error ?? "比赛不存在"),
    );
    return;
  }
  main.find("h1, .lfe-h1").first().text(contest.title);
  main.find(".lfe-marked").first().html(renderMarkdown(contest.descriptionMd));
  const statusText =
    contest.status === "running"
      ? "比赛正在进行"
      : contest.status === "upcoming"
        ? "比赛尚未开始"
        : "比赛已经结束";
  $(".side .join-card").prev("h4").text(statusText);
  $(".side .join-card p").text(
    `${formatDate(contest.startsAt)} — ${formatDate(contest.endsAt)}，${contest.participantCount ?? 0} 人参加。`,
  );
  const info = $(".side .info-card").first();
  setInfoRow($, info, "比赛编号", contest.slug);
  setInfoRow($, info, "比赛类型", String(contest.kind).toUpperCase());
  info.find('.l-flex-info-row:contains("开始时间") time').remove();
  const rows = info.find(".l-flex-info-row");
  rows.each((_, element) => {
    const row = $(element);
    const label = row.children("span").first().text().trim();
    if (label === "开始时间") {
      row.append(timeAttributes(contest.startsAt, $("<time>")).text(formatDate(contest.startsAt)));
    }
    if (label === "结束时间") {
      row.append(timeAttributes(contest.endsAt, $("<time>")).text(formatDate(contest.endsAt)));
    }
  });
}

function patchDiscussionList($, { discussions, error }) {
  appendError($, error);
  const wrap = $(".columba-content-wrap .list .row-wrap").first();
  const template = wrap.children(".row").first().clone();
  const items = discussions?.items ?? [];
  wrap.empty();
  if (!items.length) wrap.append(template.text("暂无讨论"));
  for (const item of items) {
    const row = template.clone();
    row
      .find(".title")
      .text(item.title)
      .attr("title", item.title)
      .attr("href", `/discuss/${item.id}`);
    row.find(".forum-name .name").text(item.category);
    row.find(".forum-name").attr("title", item.category);
    row.find(".user-name a").text("OpenLuogu").attr("href", "/user");
    row.find(".time time").text(formatDate(item.createdAt));
    timeAttributes(item.createdAt, row.find(".time time"));
    setText(row, ".reply", `${item.replyCount ?? 0} 回复`);
    row.find(".stick-top").css("visibility", item.pinned ? "visible" : "hidden");
    wrap.append(row);
  }
}

function patchDiscussionDetail($, { discussion, error }) {
  appendError($, error);
  const main = $(".columba-content-wrap .main").first();
  if (!discussion) {
    main.empty().append(
      create($, "h2", { class: "lfe-h2" }).text(error ?? "讨论不存在"),
    );
    return;
  }
  const article = main.children(".l-card").first();
  article.find("h1, .lfe-h1").first().text(discussion.title);
  article.find(".lfe-marked").first().html(renderMarkdown(discussion.bodyMd));
  article
    .find('.forum-name, a[href^="/discuss?forum="]')
    .first()
    .text(discussion.category)
    .attr("href", `/discuss?forum=${encodeURIComponent(discussion.category)}`);
  const author = discussion.author?.displayName ?? discussion.author?.handle ?? "OpenLuogu";
  article.find(".luogu-username a, .user-name a").first().text(author).attr("href", "/user");
  article.find("time").each((_, element) => {
    timeAttributes(discussion.createdAt, $(element)).text(formatDate(discussion.createdAt));
  });
  main.find(".reply-info .count, .reply-info .number").text(discussion.replyCount ?? 0);
  const replies = main.children(".list").first();
  if (replies.length) {
    const wrap = replies.find(".row-wrap").first();
    if (wrap.length) {
      wrap.empty().append(
        create($, "div", {
          class: "lfe-caption",
          style: "padding: 18px;",
        }).text(
          (discussion.replyCount ?? 0) > 0
            ? "回复接口将在社区模块里程碑中继续扩展。"
            : "还没有回复，来发表第一条回复吧。",
        ),
      );
    }
  }
}

function patchArticleList($, { articles, error }) {
  appendError($, error);
  const wrap = $(".columba-content-wrap .main .row-wrap").first();
  const template = wrap.children(".row").first().clone();
  const items = articles?.items ?? [];
  wrap.empty();
  if (!items.length) wrap.append(template.text("暂无文章"));
  for (const article of items) {
    const row = template.clone();
    row
      .find(".row.title a")
      .text(article.title)
      .attr("href", `/article/${encodeURIComponent(article.slug)}`);
    row.find(".row .content").text(article.summary || plainText(article.bodyMd));
    row.find(".luogu-username a").text("OpenLuogu").attr("href", "/user");
    row.find(".info > span").first().text(article.category);
    const time = row.find("time").first();
    time.text(formatDate(article.publishedAt));
    timeAttributes(article.publishedAt, time);
    const actions = row.find(".article-actions");
    setText(actions.eq(0), "span", "0");
    setText(actions.eq(1), "span", String(article.reactionCount ?? 0));
    wrap.append(row);
  }
  setText($, ".columba-content-wrap .total", `${items.length}`);
}

function patchArticleDetail($, { article, error }) {
  appendError($, error);
  const main = $(".columba-content-wrap .main").first();
  const card = main.find(".l-card").first();
  if (!article) {
    card.empty().append(
      create($, "h2", { class: "lfe-h2" }).text(error ?? "文章不存在"),
    );
    return;
  }
  card.find(".row.title a").text(article.title).attr("href", `/article/${article.slug}`);
  card.find(".row .content").html(renderMarkdown(article.bodyMd));
  card.find(".luogu-username a").text("OpenLuogu").attr("href", "/user");
  card.find(".info > span").first().text(article.category);
  const time = card.find("time").first();
  time.text(formatDate(article.publishedAt));
  timeAttributes(article.publishedAt, time);
  setText(card.find(".article-actions").eq(1), "span", String(article.reactionCount ?? 0));
}

function patchTraining($, { trainings, training, error }) {
  appendError($, error);
  const source = training
    ? [training]
    : (trainings?.items ?? []);
  const grid = $(".training-grid").first();
  const template = grid.children(".training-card-hit-area").first().clone();
  grid.empty();
  if (!source.length) grid.append(template.text("暂无训练题单"));
  for (const item of source) {
    const card = template.clone();
    card.find(".training-id").text(`#${String(item.slug).replace(/[^0-9]/g, "") || "—"}`);
    card
      .find(".training-title")
      .text(item.title)
      .attr("href", `/training/${encodeURIComponent(item.slug)}`);
    card.find(".card-desc").text(item.description ?? "");
    card.find(".bottom-item").last().find("span").last().text(String(item.problemCount ?? 0));
    card.find(".bottom-item").first().find("a").text("OpenLuogu").attr("href", "/user");
    card.find(".liquid-text").first().text(`${item.progressPercent ?? 0}%`);
    grid.append(card);
  }
  if (training) {
    $(".list-header, .training-title").first().text(training.title);
    setText($, ".training-list-card .header h2, .training-list-card .header h3", training.title);
  }
}

function patchCourses($, { courses, course, error }) {
  appendError($, error);
  const items = course ? [course] : (courses?.items ?? []);
  $(".carousel-inner a").each((index, element) => {
    const item = items[index];
    if (!item) {
      $(element).attr("href", "/class");
      return;
    }
    $(element).attr("href", `/class/${encodeURIComponent(item.slug)}`);
  });
  const tabs = $(".course-section-select .tab-wrap");
  tabs.each((index, element) => {
    const item = items[index];
    if (!item) {
      $(element).remove();
      return;
    }
    const tab = $(element).find(".tab");
    tab.children("div").first().text(item.title);
    const tip = tab.children(".tip");
    if (tip.length) tip.text(`${item.teacherName} · ${item.lessonCount} 课时`);
    else {
      tab.append(
        create($, "div", { class: "tip" }).text(
          `${item.teacherName} · ${item.lessonCount} 课时`,
        ),
      );
    }
    tab.attr("data-course", item.slug);
  });
  if (course) {
    $(".main-title, .course-container .title, .carousel-container h1")
      .first()
      .text(course.title);
    $(".brief, .course-container .brief").first().text(course.summary);
  }
}

function patchHelp($, { helpArticles, helpArticle, api, error }) {
  appendError($, error);
  const article = $(".mdxPageWrapper_Xk3U article").first();
  if (api) {
    article.empty();
    article.append(
      $("<header>").append($("<h1>").text("OpenLuogu 开放 API")),
      $("<p>").text(
        "所有公开接口统一使用 JSON、游标分页与稳定错误码。浏览器使用 HttpOnly 会话 Cookie，写请求需要 CSRF 和幂等键。",
      ),
      $("<h2>").text("接口目录"),
    );
    const list = $("<ul>");
    for (const [method, route, title] of [
      ["GET", "/api/v1/problems", "题目列表"],
      ["GET", "/api/v1/problems/{slug}", "题目详情"],
      ["POST", "/api/v1/problems/{slug}/submissions", "创建提交"],
      ["GET", "/api/v1/submissions/{id}", "提交详情"],
      ["GET", "/api/v1/contests", "比赛列表"],
      ["GET", "/api/v1/discussions", "讨论列表"],
      ["GET", "/api/v1/articles", "文章列表"],
      ["GET", "/api/v1/trainings", "训练题单"],
      ["GET", "/api/v1/courses", "课程列表"],
      ["GET", "/api/v1/help/articles", "帮助文档"],
    ]) {
      list.append(
        $("<li>").append(
          $("<code>").text(method),
          " ",
          create($, "a", { href: route }).append(create($, "code").text(route)),
          ` — ${title}`,
        ),
      );
    }
    article.append(list);
    article.append(
      $("<h2>").text("OpenAPI"),
      create($, "p").append(
        create($, "a", { href: "/api/v1/openapi.json" }).text(
          "下载 OpenAPI 文档",
        ),
      ),
    );
    return;
  }
  if (helpArticle) {
    article.empty();
    article.append(
      $("<header>").append($("<h1>").text(helpArticle.title)),
      create($, "p", { class: "lfe-caption" }).text(
        `${helpArticle.category} · 更新于 ${formatDate(helpArticle.updatedAt, false)}`,
      ),
    );
    const body = create($, "div", { class: "lfe-marked-wrap" }).append(
      create($, "div", { class: "lfe-marked" }).html(
        renderMarkdown(helpArticle.bodyMd),
      ),
    );
    article.append(body);
    return;
  }
  const items = helpArticles?.items ?? [];
  article.find("header h1").text("OpenLuogu 帮助中心");
  article.find("header").next("p").text("账号、评测、比赛、网校与社区问题的统一入口。");
  const list = article.find("ul").last();
  if (list.length) {
    list.empty();
    for (const item of items) {
      list.append(
        $("<li>").append(
          create($, "a", {
            href: `/help-center/${encodeURIComponent(item.slug)}`,
          }).text(item.title),
          ` — ${item.category}`,
        ),
      );
    }
  }
}

function patchRecords($, { records, record, error }) {
  appendError($, error);
  const main = $(".columba-content-wrap").first();
  main.find(".empty-block").remove();
  const list = create($, "div", { class: "l-card" });
  list.append(
    create($, "div", { class: "header" }).append(
      create($, "h3").text(record ? "评测详情" : "评测记录"),
    ),
  );
  const table = create($, "div", { class: "list-wrap table border" });
  const wrap = create($, "div", { class: "row-wrap" });
  table.append(wrap);
  list.append(table);
  main.append(list);

  const rows = record ? [record] : (records?.items ?? []);
  if (!rows.length) {
    wrap.append(create($, "div", { class: "row" }).text("还没有评测记录"));
    return;
  }

  for (const item of rows) {
    const row = create($, "div", { class: "row" });
    row.append(
      create($, "span").append(
        create($, "a", { href: `/record/${item.id}` }).text(
          String(item.id).slice(0, 8),
        ),
      ),
      create($, "span").append(
        create($, "a", {
          href: `/problem/${encodeURIComponent(item.problemSlug)}`,
        }).text(`${item.problemSlug} ${item.problemTitle}`),
      ),
      create($, "span").text(
        languages.find(([id]) => id === item.language)?.[1] ?? item.language,
      ),
      create($, "span").text(String(item.status).toUpperCase()),
      create($, "span").text(`${item.score ?? 0} 分`),
      create($, "span").text(formatDate(item.createdAt)),
    );
    wrap.append(row);
  }

  if (!record) return;
  const details = create($, "div", { class: "l-card" });
  details.append(
    create($, "div", { class: "header" }).append(
      create($, "h3").text(`${record.problemSlug} ${record.problemTitle}`),
    ),
  );
  const meta = create($, "div", { class: "l-form-layout row" });
  for (const [label, value] of [
    ["状态", String(record.status).toUpperCase()],
    ["分数", `${record.score ?? 0} 分`],
    ["语言", languages.find(([id]) => id === record.language)?.[1] ?? record.language],
    ["提交时间", formatDate(record.createdAt)],
    ["完成时间", formatDate(record.finishedAt)],
  ]) {
    meta.append(
      create($, "span").text(label),
      create($, "div").text(value),
    );
  }
  details.append(meta);
  const cases = record.cases ?? [];
  if (cases.length) {
    const caseTable = create($, "div", {
      class: "list-wrap table border",
    });
    const caseWrap = create($, "div", { class: "row-wrap" });
    for (const item of cases) {
      caseWrap.append(
        create($, "div", { class: "row" }).append(
          create($, "span").text(`#${item.ordinal}`),
          create($, "span").text(String(item.status).toUpperCase()),
          create($, "span").text(`${item.timeMs ?? 0} ms`),
          create($, "span").text(`${item.memoryKb ?? 0} KB`),
          create($, "span").text(`${item.points ?? 0} 分`),
        ),
      );
    }
    caseTable.append(caseWrap);
    details.append(caseTable);
  }
  if (record.compileOutput) {
    details.append(
      create($, "h3").text("编译输出"),
      create($, "pre", { class: "lfe-code" }).text(record.compileOutput),
    );
  }
  if (record.sourceCode) {
    details.append(
      create($, "h3").text("源代码"),
      create($, "pre", { class: "lfe-code" }).text(record.sourceCode),
    );
  }
  main.append(details);
}

function patchAuth($, { mode, next, user }) {
  const main = $(".columba-content-wrap .main-content").first();
  const card = main.children(".l-card").first();
  const rowTemplate = card.find(".l-form-layout.row").first().clone();
  card.empty();
  card.append(
    create($, "h2", { class: "lfe-h2" }).text(
      user
        ? "账号"
        : mode === "register"
          ? "注册 OpenLuogu"
          : "登录 OpenLuogu",
    ),
  );
  if (user) {
    card.append(
      $("<p>").text(`当前登录：${user.displayName} (@${user.handle})`),
      create($, "p").append(
        create($, "a", { href: "/" }).text("返回首页"),
      ),
    );
    return;
  }
  const form = $("<form>", {
    "data-auth-form": "",
    "data-mode": mode,
    "data-next": next,
  });
  const fields =
    mode === "register"
      ? [
          ["handle", "用户名", "text", "username"],
          ["displayName", "显示名称", "text", "name"],
          ["email", "邮箱（可选）", "email", "email"],
          ["password", "密码", "password", "new-password"],
        ]
      : [
          ["account", "用户名或邮箱", "text", "username"],
          ["password", "密码", "password", "current-password"],
        ];
  for (const [name, label, type, autocomplete] of fields) {
    const row = rowTemplate.clone();
    row.children("span").first().text(label);
    const body = row.children("div").first();
    body.empty().append(
      create($, "input", {
        name,
        type,
        autocomplete,
        required: "",
        class: "lform-size-middle",
        style: "width:100%;",
        ...(name === "password" ? { minlength: "8" } : {}),
      }),
    );
    form.append(row);
  }
  form.append(
    create($, "p", {
      class: "lfe-caption",
      "data-form-message": "",
      role: "status",
    }),
    create($, "button", {
      type: "submit",
      class: "solid lform-size-middle",
    }).text(mode === "register" ? "注册并登录" : "登录"),
    create($, "p", { class: "lfe-caption" }).append(
      mode === "register"
        ? create($, "a", {
            href: `/login?next=${encodeURIComponent(next)}`,
          }).text("已有账号，直接登录")
        : create($, "a", {
            href: `/register?next=${encodeURIComponent(next)}`,
          }).text("创建账号"),
    ),
  );
  card.append(form);
}

function patchTicket($, { user, error }) {
  appendError($, error);
  const cards = $(".columba-content-wrap > .l-card");
  const formCard = cards.eq(1);
  formCard.empty();
  if (!user) {
    formCard.append(
      $("<h3>").text("登录后提交工单"),
      create($, "p").append(
        create($, "a", { href: "/login?next=/ticket" }).text(
          "登录 OpenLuogu",
        ),
      ),
    );
    return;
  }
  const form = create($, "form", { "data-ticket-form": "" });
  form.append($("<h3>").text("新建工单"));
  const fields = [
    ["category", "问题分类", "select", ["账号与登录", "判题问题", "内容审核", "产品建议", "其他"]],
    ["subject", "标题", "text"],
    ["details", "详细说明", "textarea"],
  ];
  for (const [name, label, type, options] of fields) {
    const field = create($, "label", {
      style: "display:block;margin:12px 0;",
    }).append(create($, "span", { class: "lfe-caption" }).text(label));
    if (type === "select") {
      const select = create($, "select", {
        name,
        class: "lform-size-middle",
        style: "width:100%;",
      });
      for (const option of options) select.append($("<option>").text(option));
      field.append(select);
    } else if (type === "textarea") {
      field.append(
        create($, "textarea", {
          name,
          rows: "7",
          class: "lform-size-middle",
          style: "width:100%;",
          placeholder: "补充复现步骤、题号或提交 ID",
        }),
      );
    } else {
      field.append(
        create($, "input", {
          name,
          type,
          required: "",
          minlength: "4",
          maxlength: "120",
          class: "lform-size-middle",
          style: "width:100%;",
        }),
      );
    }
    form.append(field);
  }
  form.append(
    create($, "p", {
      class: "lfe-caption",
      "data-form-message": "",
      role: "status",
    }),
    create($, "button", {
      type: "submit",
      class: "solid lform-size-middle",
    }).text("提交工单"),
  );
  formCard.append(form);
}

function patchAdmin($, { stats, users, error, user }) {
  appendError($, error);
  const container = $(".admin-card-container").first();
  const cards = container.children(".admin-card");
  if (!user || user.role !== "admin") {
    cards.slice(1).remove();
    const card = cards.first();
    card.find(".header h3").text("需要管理员权限");
    card.find(".body").empty().append(
      $("<p>").text("Rust API 拒绝了当前账号的后台访问请求。"),
      create($, "p").append(
        create($, "a", { href: "/login?next=/admin" }).text(
          "使用管理员账号登录",
        ),
      ),
    );
    return;
  }
  const first = cards.first();
  const rowTemplate = first.find(".body .row").first().clone();
  first.find(".header h3").text("用户管理");
  const wrap = first.find(".body .row-wrap").first();
  wrap.empty();
  for (const item of users?.items ?? []) {
    const row = rowTemplate.clone();
    row.children("span").eq(0).text(String(item.id).slice(0, 8));
    row.children("span").eq(1).find("a").text(item.displayName || item.handle).attr("href", "/user");
    row.append(
      $("<span>").text(item.role),
      $("<span>").text(item.status),
      $("<span>").text(formatDate(item.createdAt, false)),
    );
    wrap.append(row);
  }
  if (!wrap.children().length) wrap.append(rowTemplate.text("暂无用户"));

  cards.slice(1).remove();
  const statRows = [
    ["注册用户", stats?.users],
    ["公开题目", stats?.problems],
    ["累计提交", stats?.submissions],
    ["队列任务", stats?.queued],
  ];
  for (const [label, value] of statRows) {
    const card = first.clone();
    card.find(".header h3").text(label);
    card.find(".body").empty().append(
      create($, "div", {
        class: "lfe-h2",
        style: "padding: 20px; font-size: 2em;",
      }).text(value ?? "—"),
    );
    container.append(card);
  }
}

function patchUser($, { user }) {
  if (!user) {
    const card = $(".name").first();
    card.text("请先登录").closest(".user-info").append(
      create($, "a", { href: "/login?next=/user" }).text("登录"),
    );
    return;
  }
  $(".user-header-top .avatar").attr("src", user.avatarUrl || "/assets/avatar.svg");
  $(".user-header-top .user-name, .user-header-top .luogu-username").first().text(user.displayName);
  $(".user-header-top .slogan").text(`@${user.handle} · ${user.role}`);
  $('a[href^="/user/1000"]').each((_, element) => {
    $(element).attr("href", $(element).attr("href").replace("/user/1000", "/user"));
  });
}

function patchHome($, { problems, contests, discussions, error, user }) {
  appendError($, error);
  if (user) {
    $(".lg-punch h2 a").text(user.handle).attr("href", "/user");
  }
  const problemJump = $('input[name="toproblem"]').first();
  problemJump.attr("data-problem-jump", "");
  $('button[name="goto"]').attr("data-problem-jump-submit", "");
  const recent = $(".lg-index-benben").first();
  const panel = recent.children(".lg-index-contest").first().clone();
  recent.children(".lg-index-contest").remove();
  for (const contest of (contests?.items ?? []).slice(0, 5)) {
    const item = panel.clone();
    item.find(".am-panel-title a").text(contest.title).attr("href", `/contest/${contest.slug}`);
    item.find(".am-panel-bd strong").text(
      contest.status === "running" ? "进行中" : contest.status === "upcoming" ? "未开始" : "已结束",
    );
    item.find(".am-panel-bd a.colored").text("OpenLuogu官方团队").attr("href", "/user");
    item.find(".lg-right").html(
      `${formatDate(contest.startsAt)}<br>${formatDate(contest.endsAt)}`,
    );
    recent.append(item);
  }
  const discussionPanel = $(".lg-index-content .lg-index-benben, .lg-index-content .lg-article")
    .filter((_, element) => $(element).text().includes("最新讨论"))
    .first();
  if (discussionPanel.length && discussions?.items?.length) {
    const links = discussionPanel.find('a[href^="/discuss/"]');
    links.each((index, element) => {
      const item = discussions.items[index];
      if (!item) return;
      $(element).attr("href", `/discuss/${item.id}`).text(item.title);
    });
  }
  const firstProblem = problems?.items?.[0];
  if (firstProblem) {
    problemJump.attr("placeholder", `例：${firstProblem.slug}，${firstProblem.title}`);
  }
}

export function patchMirrorPage($, { pageKey, data = {}, context = {} }) {
  switch (pageKey) {
    case "@page/home":
      patchHome($, data);
      break;
    case "@page/problem-list":
      patchProblemList($, data);
      break;
    case "@page/problem-detail":
      patchProblemDetail($, data);
      break;
    case "@page/contest-list":
      patchContestList($, data);
      break;
    case "@page/contest-detail":
      patchContestDetail($, data);
      break;
    case "@page/discussion-list":
      patchDiscussionList($, data);
      break;
    case "@page/discussion-detail":
      patchDiscussionDetail($, data);
      break;
    case "@page/article-list":
      patchArticleList($, data);
      break;
    case "@page/article-detail":
      patchArticleDetail($, data);
      break;
    case "@page/training-list":
    case "@page/training-detail":
      patchTraining($, data);
      break;
    case "@page/record-list":
    case "@page/record-detail":
      patchRecords($, data);
      break;
    case "@page/class":
    case "@page/class-detail":
      patchCourses($, data);
      break;
    case "@page/help":
    case "@page/api":
      patchHelp($, data);
      break;
    case "@page/ticket":
      patchTicket($, data);
      break;
    case "@page/admin":
      patchAdmin($, data);
      break;
    case "@page/auth":
      patchAuth($, data);
      break;
    case "@page/user":
      patchUser($, data);
      break;
    default:
      break;
  }
  $("main").attr("data-mirror-page", pageKey);
  $("body").attr("data-openluogu-route", context.pathname ?? "");
}
