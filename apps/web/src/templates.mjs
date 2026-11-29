import { languages } from "./config.mjs";
import { plainText, renderMarkdown } from "./markdown.mjs";

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function attr(value = "") {
  return escapeHtml(value);
}

export function formatDate(value, options = {}) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: options.dateStyle ?? "medium",
    ...(options.timeStyle ? { timeStyle: options.timeStyle } : {}),
    timeZone: "Asia/Shanghai",
  }).format(date);
}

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
  const [label, color] = difficultyMeta[Math.max(0, Math.min(6, Number(value) - 1))];
  return `<span class="ol-difficulty" data-color="${color}">${label}</span>`;
}

function tags(values = []) {
  if (!values.length) return '<span class="ol-muted">暂无标签</span>';
  return values
    .slice(0, 4)
    .map((tag) => `<span class="ol-tag">${escapeHtml(tag)}</span>`)
    .join("");
}

export function statusBadge(status) {
  const normalized = String(status || "unknown").toLowerCase();
  return `<span class="ol-status" data-status="${attr(normalized)}">${escapeHtml(
    normalized.toUpperCase(),
  )}</span>`;
}

function empty(title, text, href = "/problem/list", action = "去题库") {
  return `<div class="ol-empty">
    <div class="ol-empty-mark">OL</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(text)}</p>
    <a class="ol-button primary" href="${attr(href)}">${escapeHtml(action)}</a>
  </div>`;
}

function pageIntro(title, subtitle, actions = "") {
  return `<div class="ol-page-intro">
    <div>
      <div class="ol-eyebrow">OPEN JUDGE · COMMUNITY · LEARNING</div>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
    </div>
    ${actions ? `<div class="ol-page-actions">${actions}</div>` : ""}
  </div>`;
}

export function homePage({
  problems,
  contests,
  discussions,
  articles,
  trainings,
  courses,
  user = null,
  error = null,
}) {
  const problemItems = problems?.items?.slice(0, 5) ?? [];
  const contestItems = contests?.items?.slice(0, 3) ?? [];
  const discussionItems = discussions?.items?.slice(0, 4) ?? [];
  const articleItems = articles?.items?.slice(0, 3) ?? [];
  const trainingItems = trainings?.items?.slice(0, 2) ?? [];
  const courseItems = courses?.items?.slice(0, 2) ?? [];
  const content = `<div class="ol-home-page">
    <section class="ol-home-hero">
      <div class="ol-home-hero-copy">
        <div class="ol-eyebrow">OPEN SOURCE · SELF-HOSTED · ALGORITHM LEARNING</div>
        <h1>在 OpenLuogu，<br><span>享受 Coding 的欢乐</span></h1>
        <p>题库、评测、社区、比赛、训练、网校与帮助中心，一套可自托管、可扩展的开源平台。</p>
        <div class="ol-home-actions">
          <a class="ol-button primary" href="/problem/list">开始做题</a>
          <a class="ol-button" href="/contest/list">查看比赛</a>
          <a class="ol-text-link" href="https://github.com/TNTnext/OpenLuogu">GitHub 开源仓库 →</a>
        </div>
        <div class="ol-home-metrics">
          <span><b>${problems?.items?.length ?? 0}</b> 道公开题</span>
          <span><b>11</b> 种语言</span>
          <span><b>MIT</b> 开源许可</span>
        </div>
      </div>
      <div class="ol-home-terminal" aria-label="OpenLuogu 评测状态">
        <div class="ol-home-terminal-bar"><i></i><i></i><i></i><span>judge / accepted</span></div>
        <pre><code><span class="ol-code-dim">$</span> openluogu submit A1000.cpp
<span class="ol-code-dim">→</span> compile  cpp20   <b>OK</b>
<span class="ol-code-dim">→</span> sandbox  no-net  <b>OK</b>
<span class="ol-code-dim">→</span> test #1  #2  #3  <b>AC</b>
<span class="ol-code-ac">Accepted · 100 / 100</span></code></pre>
      </div>
    </section>
    ${
      error
        ? `<div class="ol-banner danger">${escapeHtml(error)}</div>`
        : ""
    }
    <div class="ol-home-grid">
      <section class="l-card ol-home-panel ol-home-problems">
        <div class="ol-home-panel-head"><div><span class="ol-eyebrow">PROBLEM SET</span><h2>今日推荐</h2></div><a href="/problem/list">全部题目 →</a></div>
        <div class="ol-home-problem-list">
          ${
            problemItems
              .map(
                (problem, index) => `<a href="/problem/${attr(problem.slug)}">
                  <span class="ol-home-problem-index">0${index + 1}</span>
                  <span class="ol-home-problem-title"><b>${escapeHtml(problem.slug)}</b>${escapeHtml(problem.title)}</span>
                  ${difficulty(problem.difficulty)}
                  <span class="ol-home-problem-tags">${tags(problem.tags)}</span>
                </a>`,
              )
              .join("") ||
            '<p class="ol-muted">题库暂不可用，请检查 Rust API。</p>'
          }
        </div>
      </section>
      <section class="l-card ol-home-panel ol-home-contests">
        <div class="ol-home-panel-head"><div><span class="ol-eyebrow">CONTEST</span><h2>比赛日程</h2></div><a href="/contest/list">全部比赛 →</a></div>
        ${
          contestItems
            .map(
              (contest) => `<a class="ol-home-contest" href="/contest/${attr(contest.slug)}">
                <span class="ol-home-contest-state" data-status="${attr(contest.status)}">${contest.status === "running" ? "LIVE" : contest.status === "upcoming" ? "SOON" : "ENDED"}</span>
                <span><b>${escapeHtml(contest.title)}</b><small>${formatDate(contest.startsAt, { dateStyle: "medium", timeStyle: "short" })}</small></span>
                <em>${contest.participantCount} 人</em>
              </a>`,
            )
            .join("") ||
          '<p class="ol-muted">暂无比赛安排。</p>'
        }
      </section>
      <section class="l-card ol-home-panel">
        <div class="ol-home-panel-head"><div><span class="ol-eyebrow">COMMUNITY</span><h2>社区动态</h2></div><a href="/discuss">讨论区 →</a></div>
        <div class="ol-home-feed">
          ${
            discussionItems
              .map(
                (item) => `<a href="/discuss/${attr(item.id)}"><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.category)} · ${item.replyCount} 回复</span></a>`,
              )
              .join("") ||
            '<p class="ol-muted">还没有讨论。</p>'
          }
        </div>
      </section>
      <section class="l-card ol-home-panel">
        <div class="ol-home-panel-head"><div><span class="ol-eyebrow">LEARNING</span><h2>训练与课程</h2></div><a href="/training/list">学习中心 →</a></div>
        <div class="ol-home-learning">
          ${trainingItems
            .map(
              (item) => `<a href="/training/${attr(item.slug)}"><span>${Math.max(0, Number(item.progressPercent ?? 0))}%</span><b>${escapeHtml(item.title)}</b><small>${item.problemCount} 道题</small></a>`,
            )
            .join("")}
          ${courseItems
            .map(
              (item) => `<a href="/class/${attr(item.slug)}"><span>CLASS</span><b>${escapeHtml(item.title)}</b><small>${item.lessonCount} 课时</small></a>`,
            )
            .join("")}
        </div>
      </section>
      <section class="l-card ol-home-panel ol-home-articles">
        <div class="ol-home-panel-head"><div><span class="ol-eyebrow">EDITORIAL</span><h2>精选专栏</h2></div><a href="/article">文章广场 →</a></div>
        ${
          articleItems
            .map(
              (article) => `<a href="/article/${attr(article.slug)}"><span class="ol-tag">${escapeHtml(article.category)}</span><b>${escapeHtml(article.title)}</b><p>${escapeHtml(article.summary)}</p><small>${article.reactionCount} 赞 · ${formatDate(article.publishedAt)}</small></a>`,
            )
            .join("") ||
          '<p class="ol-muted">还没有公开文章。</p>'
        }
      </section>
      <section class="l-card ol-home-panel ol-home-join">
        <span class="ol-eyebrow">YOUR WORKSPACE</span>
        <h2>${user ? `欢迎回来，${escapeHtml(user.displayName)}` : "建立你的算法学习档案"}</h2>
        <p>从第一道 A+B 到比赛训练，提交、记录和学习进度都集中在一个账号。</p>
        <a class="ol-button primary" href="${user ? "/problem/list" : "/register"}">${user ? "继续训练" : "免费注册"}</a>
        <a class="ol-button" href="/api">开放 API</a>
      </section>
    </div>
  </div>`;
  return { content, title: "首页" };
}

export function problemListPage({ problems, query = {}, error = null, quiz = false }) {
  const items = problems?.items ?? [];
  const rows = items
    .map(
      (problem) => `<div class="ol-table-row ol-problem-row">
        <div class="ol-status-cell">${
          problem.accepted === true
            ? '<span class="ol-check">✓</span>'
            : '<span class="ol-dash">—</span>'
        }</div>
        <div class="ol-problem-id">${escapeHtml(problem.slug)}</div>
        <div class="ol-problem-title">
          <a href="/problem/${attr(problem.slug)}">${escapeHtml(problem.title)}</a>
        </div>
        <div class="ol-tag-cell">${tags(problem.tags)}</div>
        <div>${difficulty(problem.difficulty)}</div>
        <div class="ol-rate">${
          problem.acceptanceRate == null
            ? "—"
            : `${(Number(problem.acceptanceRate) * 100).toFixed(1)}%`
        }</div>
      </div>`,
    )
    .join("");

  const content = `<div class="sidebar-container layout ol-list-layout">
    <aside class="side">
      <div class="l-card ol-side-card">
        <h3 class="lfe-h3">${quiz ? "有题练习" : "题库导航"}</h3>
        <a class="ol-side-link active" href="/problem/list">全部题目 <b>${items.length}</b></a>
        <a class="ol-side-link" href="/problem/list?difficulty=1">入门基础</a>
        <a class="ol-side-link" href="/problem/list?difficulty=3">普及训练</a>
        <a class="ol-side-link" href="/problem/list?difficulty=5">提高挑战</a>
        <a class="ol-side-link" href="/ti">OpenLuogu 有题 <span class="ol-mini-badge">BETA</span></a>
        <a class="ol-side-link" href="/api">开放 API</a>
      </div>
      <div class="l-card ol-side-note">
        <strong>判题状态</strong>
        <p>多语言隔离判题已接入。提交后可在评测记录中查看逐测试点结果。</p>
        <span class="ol-live-dot"></span> Rust Judge online
      </div>
    </aside>
    <div class="main">
      ${pageIntro(
        quiz ? "OpenLuogu 有题" : "题目列表",
        quiz ? "按专题快速进入练习，保留镜像题表的信息密度。" : "搜索、筛选并开始你的下一次提交。",
        `<a class="ol-button" href="/record/list">评测记录</a><a class="ol-button primary" href="/problem/A1000">开始做题</a>`,
      )}
      ${
        error
          ? `<div class="ol-banner danger">${escapeHtml(error)} <a href="">重试</a></div>`
          : ""
      }
      <form class="l-card ol-filter-card" method="get" action="/problem/list">
        <div class="ol-filter-grid">
          <label>关键词
            <input name="q" value="${attr(query.q ?? "")}" placeholder="题号或标题">
          </label>
          <label>难度
            <select name="difficulty">
              <option value="">全部难度</option>
              ${difficultyMeta
                .map(
                  ([label], index) =>
                    `<option value="${index + 1}" ${
                      String(query.difficulty ?? "") === String(index + 1)
                        ? "selected"
                        : ""
                    }>${label}</option>`,
                )
                .join("")}
            </select>
          </label>
          <button class="ol-button primary" type="submit">筛选题目</button>
          <a class="ol-button" href="/problem/list">重置</a>
        </div>
      </form>
      <div class="l-card ol-table-card">
        <div class="ol-card-head">
          <div><span class="ol-count">${items.length}</span> 道公开题目</div>
          <div class="ol-key"><span class="ol-check">✓</span> 已通过 <span class="ol-dash">—</span> 未尝试</div>
        </div>
        ${
          items.length
            ? `<div class="ol-table">
                <div class="ol-table-head ol-problem-row">
                  <div>状态</div><div>编号</div><div>题目名称</div><div>标签</div><div>难度</div><div>通过率</div>
                </div>
                ${rows}
              </div>`
            : empty("没有符合条件的题目", "换一个关键词或难度再试一次。")
        }
      </div>
    </div>
  </div>`;
  return { content, title: quiz ? "有题" : "题目列表" };
}

export function problemDetailPage({ problem, error = null, user = null }) {
  if (!problem) {
    return {
      content: `<div class="ol-standalone">${empty(
        "题目暂时不可用",
        error ?? "API 未返回题目详情。",
      )}</div>`,
      title: "题目",
    };
  }

  const samples = (problem.samples ?? [])
    .map(
      (sample, index) => `<div class="ol-sample">
        <div class="ol-sample-head">样例 #${index + 1}</div>
        <div class="ol-sample-pair">
          <section><label>输入</label><pre class="lfe-code">${escapeHtml(sample.input)}</pre></section>
          <section><label>输出</label><pre class="lfe-code">${escapeHtml(sample.output)}</pre></section>
        </div>
        ${
          sample.explanationMd
            ? `<details><summary>样例说明</summary>${renderMarkdown(sample.explanationMd)}</details>`
            : ""
        }
      </div>`,
    )
    .join("");

  const content = `<div class="sidebar-container reverse layout ol-problem-page">
    <aside class="side">
      <div class="l-card ol-problem-summary">
        <div class="ol-problem-kicker">${escapeHtml(problem.slug)}</div>
        <h1>${escapeHtml(problem.title)}</h1>
        <div class="ol-summary-meta">
          ${difficulty(problem.difficulty)}
          <span>${Math.round(problem.timeLimitMs / 1000)} s</span>
          <span>${problem.memoryLimitMb} MB</span>
        </div>
        <div class="ol-summary-tags">${tags(problem.tags)}</div>
        <hr>
        <div class="ol-summary-row"><span>状态</span><b>${
          problem.accepted ? "已通过" : problem.attempted ? "尝试过" : "未提交"
        }</b></div>
        <div class="ol-summary-row"><span>评测</span><b>隔离沙箱</b></div>
        <a class="ol-button primary ol-block" href="#ol-submit">提交代码</a>
        <a class="ol-button ol-block" href="/record/list?problem=${attr(problem.slug)}">我的记录</a>
      </div>
      <div class="l-card ol-side-note">
        <strong>安全提示</strong>
        <p>用户代码默认禁网、只读系统目录，并受 CPU、内存、进程和输出大小限制。</p>
      </div>
    </aside>
    <div class="main">
      ${
        error
          ? `<div class="ol-banner danger">${escapeHtml(error)}</div>`
          : ""
      }
      <article class="l-card problem ol-problem-statement">
        <div class="ol-statement-head">
          <div>
            <span class="ol-problem-kicker">${escapeHtml(problem.slug)} · ${difficulty(problem.difficulty)}</span>
            <h1>${escapeHtml(problem.title)}</h1>
          </div>
          <a class="ol-button" href="/problem/list">返回题库</a>
        </div>
        <h2 class="lfe-h2">题目描述</h2>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(problem.statementMd)}</div></div>
        <h2 class="lfe-h2">输入格式</h2>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(problem.inputMd)}</div></div>
        <h2 class="lfe-h2">输出格式</h2>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(problem.outputMd)}</div></div>
        <h2 class="lfe-h2">样例</h2>
        <div class="io-sample">${samples || '<p class="ol-muted">本题暂未配置公开样例。</p>'}</div>
        ${
          problem.hintMd
            ? `<h2 class="lfe-h2">提示</h2><div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(problem.hintMd)}</div></div>`
            : ""
        }
      </article>
      <section class="l-card ol-submit-card" id="ol-submit">
        <div class="ol-card-head">
          <div><h2 class="lfe-h2">提交代码</h2><p>提交后自动进入 Rust 判题队列。</p></div>
          ${statusBadge(problem.accepted ? "accepted" : problem.attempted ? "attempted" : "pending")}
        </div>
        ${
          user
            ? `<form data-submit-form data-problem="${attr(problem.slug)}">
                <div class="ol-editor-toolbar">
                  <select name="language" aria-label="编程语言">
                    ${languages
                      .map(
                        ([id, name]) =>
                          `<option value="${id}" ${id === "cpp20" ? "selected" : ""}>${name}</option>`,
                      )
                      .join("")}
                  </select>
                  <button type="button" class="ol-button small" data-editor-template="cpp20">插入 C++ 模板</button>
                  <button type="button" class="ol-button small" data-editor-template="python312">插入 Python 模板</button>
                  <span class="ol-editor-hint">Tab 缩进 · 草稿自动保存在本机</span>
                </div>
                <textarea class="ol-code-editor" name="sourceCode" spellcheck="false" aria-label="源代码" placeholder="在此粘贴或输入代码…"></textarea>
                <div class="ol-submit-actions">
                  <span class="ol-form-message" data-form-message></span>
                  <button class="ol-button primary" type="submit">提交评测</button>
                </div>
              </form>`
            : `<div class="ol-login-callout"><div><strong>登录后提交代码</strong><p>会话使用 HttpOnly Cookie，写请求带 CSRF 校验。</p></div><a class="ol-button primary" href="/login?next=${encodeURIComponent(`/problem/${problem.slug}`)}">登录</a></div>`
        }
      </section>
    </div>
  </div>`;
  return { content, title: `${problem.slug} ${problem.title}` };
}

export function contestListPage({ contests, error = null }) {
  const items = contests?.items ?? [];
  const rows = items
    .map((contest) => {
      const statusText =
        contest.status === "running" ? "进行中" : contest.status === "upcoming" ? "未开始" : "已结束";
      return `<div class="ol-contest-row">
        <div class="ol-contest-status" data-status="${attr(contest.status)}">${statusText}</div>
        <div class="ol-contest-main">
          <div class="ol-contest-title-row">
            <a href="/contest/${attr(contest.slug)}">${escapeHtml(contest.title)}</a>
            <span class="ol-tag">${escapeHtml(contest.kind.toUpperCase())}</span>
          </div>
          <div class="ol-contest-meta">
            <span>${formatDate(contest.startsAt, { dateStyle: "medium", timeStyle: "short" })}</span>
            <span>至 ${formatDate(contest.endsAt, { dateStyle: "medium", timeStyle: "short" })}</span>
            <span>${contest.participantCount} 人参赛</span>
          </div>
        </div>
        <a class="ol-button small" href="/contest/${attr(contest.slug)}">查看</a>
      </div>`;
    })
    .join("");

  const content = `<div class="ol-content-wide">
    ${pageIntro("比赛", "OI、ICPC 与公开赛均在同一套赛事界面中管理。", '<a class="ol-button" href="/ranking">排行榜</a>')}
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="l-card ol-filter-card">
      <div class="ol-filter-tabs">
        <button class="active" type="button">全部比赛</button>
        <button type="button">进行中</button>
        <button type="button">即将开始</button>
        <button type="button">已结束</button>
      </div>
      <div class="ol-filter-aside">共 ${items.length} 场比赛</div>
    </div>
    <div class="l-card ol-table-card">${rows || empty("暂无比赛", "管理员创建比赛后会显示在这里。", "/", "返回首页")}</div>
  </div>`;
  return { content, title: "比赛" };
}

export function contestDetailPage({ contest, error = null }) {
  if (!contest) {
    return {
      content: `<div class="ol-standalone">${empty("比赛不存在", error ?? "没有找到该比赛。", "/contest/list", "返回比赛")}</div>`,
      title: "比赛",
    };
  }
  const content = `<div class="ol-content-wide">
    <div class="ol-detail-hero" data-status="${attr(contest.status)}">
      <div class="ol-eyebrow">${escapeHtml(contest.kind.toUpperCase())} · ${escapeHtml(contest.status.toUpperCase())}</div>
      <h1>${escapeHtml(contest.title)}</h1>
      <p>${formatDate(contest.startsAt, { dateStyle: "full", timeStyle: "short" })} — ${formatDate(contest.endsAt, { timeStyle: "short" })}</p>
      <div class="ol-detail-stats"><span><b>${contest.participantCount}</b> 参赛者</span><span><b>实时</b> 榜单</span><span><b>自动</b> 评测</span></div>
    </div>
    <div class="ol-two-column">
      <article class="l-card ol-article-card">
        <h2 class="lfe-h2">比赛说明</h2>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(contest.descriptionMd)}</div></div>
      </article>
      <aside class="l-card ol-action-card">
        <h3 class="lfe-h3">参赛操作</h3>
        <button class="ol-button primary ol-block" type="button" data-coming-soon="比赛报名">报名比赛</button>
        <a class="ol-button ol-block" href="/contest/${attr(contest.slug)}/ranking">查看榜单</a>
        <a class="ol-button ol-block" href="/problem/list">浏览题目</a>
      </aside>
    </div>
  </div>`;
  return { content, title: contest.title };
}

export function discussionListPage({ discussions, error = null }) {
  const items = discussions?.items ?? [];
  const rows = items
    .map(
      (item) => `<a class="ol-feed-row" href="/discuss/${attr(item.id)}">
        <div class="ol-feed-main">
          <div class="ol-feed-title">${item.pinned ? '<span class="ol-pin">置顶</span>' : ""}${escapeHtml(item.title)}</div>
          <div class="ol-feed-meta"><span>${escapeHtml(item.category)}</span><span>${formatDate(item.createdAt)}</span></div>
        </div>
        <div class="ol-feed-numbers"><span>${item.replyCount} 回复</span><span>${item.viewCount} 浏览</span></div>
      </a>`,
    )
    .join("");
  const content = `<div class="sidebar-container layout ol-list-layout">
    <aside class="side">
      <div class="l-card ol-side-card">
        <h3 class="lfe-h3">社区版块</h3>
        <a class="ol-side-link active" href="/discuss">全部讨论 <b>${items.length}</b></a>
        <a class="ol-side-link" href="/discuss">学习交流</a>
        <a class="ol-side-link" href="/discuss">题目求助</a>
        <a class="ol-side-link" href="/article">专栏文章</a>
        <a class="ol-side-link" href="/help-center/rules/community/">社区规则</a>
      </div>
    </aside>
    <div class="main">
      ${pageIntro("讨论社区", "围绕算法学习、题目求助与产品反馈展开高质量交流。", '<a class="ol-button primary" href="/discuss/new">发起讨论</a>')}
      ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
      <div class="l-card ol-feed">${rows || empty("还没有讨论", "成为第一个发起讨论的人。", "/discuss/new", "发起讨论")}</div>
    </div>
  </div>`;
  return { content, title: "讨论" };
}

export function discussionDetailPage({ discussion, error = null, user }) {
  if (!discussion) {
    return {
      content: `<div class="ol-standalone">${empty("讨论不存在", error ?? "该讨论不存在或已删除。", "/discuss", "返回社区")}</div>`,
      title: "讨论",
    };
  }
  const content = `<div class="sidebar-container layout ol-list-layout">
    <aside class="side">
      <div class="l-card ol-side-card">
        <h3>${escapeHtml(discussion.author?.displayName ?? discussion.author?.handle ?? "OpenLuogu")}</h3>
        <p class="ol-muted">@${escapeHtml(discussion.author?.handle ?? "community")}</p>
        <hr><div class="ol-summary-row"><span>版块</span><b>${escapeHtml(discussion.category)}</b></div>
        <div class="ol-summary-row"><span>浏览</span><b>${discussion.viewCount}</b></div>
        <div class="ol-summary-row"><span>回复</span><b>${discussion.replyCount}</b></div>
      </div>
    </aside>
    <div class="main">
      <article class="l-card ol-article-card">
        <div class="ol-article-head"><span class="ol-tag">${escapeHtml(discussion.category)}</span><h1>${escapeHtml(discussion.title)}</h1><p>${formatDate(discussion.createdAt, { dateStyle: "long", timeStyle: "short" })}</p></div>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(discussion.bodyMd)}</div></div>
      </article>
      <section class="l-card ol-reply-card">
        <h2 class="lfe-h2">参与讨论</h2>
        ${
          user
            ? `<form data-coming-soon-form="回复功能"><textarea placeholder="写下你的回复…" aria-label="回复内容"></textarea><div class="ol-submit-actions"><span class="ol-form-message"></span><button class="ol-button primary" type="submit">发布回复</button></div></form>`
            : '<div class="ol-login-callout"><div><strong>登录后参与讨论</strong><p>保持友善、具体，并尊重社区规则。</p></div><a class="ol-button primary" href="/login">登录</a></div>'
        }
      </section>
    </div>
  </div>`;
  return { content, title: discussion.title };
}

export function articleListPage({ articles, error = null }) {
  const items = articles?.items ?? [];
  const rows = items
    .map(
      (article) => `<article class="ol-article-row">
        <div class="ol-article-row-main">
          <span class="ol-tag">${escapeHtml(article.category)}</span>
          <h3><a href="/article/${attr(article.slug)}">${escapeHtml(article.title)}</a></h3>
          <p>${escapeHtml(article.summary)}</p>
        </div>
        <div class="ol-article-row-side"><span>${article.reactionCount} 赞</span><time>${formatDate(article.publishedAt)}</time><a href="/article/${attr(article.slug)}">阅读 →</a></div>
      </article>`,
    )
    .join("");
  const content = `<div class="ol-content-wide">
    ${pageIntro("专栏", "把算法知识、学习路径与工程经验沉淀为可检索的文章。", '<a class="ol-button primary" href="/article/new">写文章</a>')}
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="l-card ol-article-list">${rows || empty("还没有文章", "先发布一篇学习笔记吧。", "/article/new", "写文章")}</div>
  </div>`;
  return { content, title: "专栏" };
}

export function articleDetailPage({ article, error = null }) {
  if (!article) {
    return {
      content: `<div class="ol-standalone">${empty("文章不存在", error ?? "该文章不存在或尚未公开。", "/article", "返回专栏")}</div>`,
      title: "文章",
    };
  }
  const content = `<div class="ol-reading-layout">
    <article class="l-card ol-article-card">
      <div class="ol-article-head">
        <span class="ol-tag">${escapeHtml(article.category)}</span>
        <h1>${escapeHtml(article.title)}</h1>
        <p>${escapeHtml(article.author?.displayName ?? article.author?.handle ?? "OpenLuogu")} · ${formatDate(article.publishedAt, { dateStyle: "long", timeStyle: "short" })}</p>
      </div>
      <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(article.bodyMd)}</div></div>
      <div class="ol-article-footer"><span>${article.reactionCount} 人点赞</span><button class="ol-button small" data-copy-link>复制链接</button></div>
    </article>
    <aside class="ol-reading-aside">
      <div class="l-card"><h3 class="lfe-h3">文章信息</h3><p class="ol-muted">${escapeHtml(article.summary)}</p></div>
      <div class="l-card"><h3 class="lfe-h3">继续阅读</h3><a class="ol-side-link" href="/article">全部文章</a><a class="ol-side-link" href="/discuss">参与讨论</a><a class="ol-side-link" href="/training/list">训练题单</a></div>
    </aside>
  </div>`;
  return { content, title: article.title };
}

export function trainingListPage({ trainings, error = null }) {
  const items = trainings?.items ?? [];
  const cards = items
    .map(
      (training) => `<a class="ol-training-card" href="/training/${attr(training.slug)}">
        <div class="ol-training-mark">${training.progressPercent ?? 0}%</div>
        <div class="ol-training-body">
          <span class="ol-tag">${difficulty(training.difficulty)}</span>
          <h3>${escapeHtml(training.title)}</h3>
          <p>${escapeHtml(plainText(training.description, 130))}</p>
          <div class="ol-training-meta"><span>${training.problemCount} 道题</span><span>进度 ${training.progressPercent ?? 0}%</span></div>
        </div>
      </a>`,
    )
    .join("");
  const content = `<div class="ol-content-wide">
    ${pageIntro("训练题单", "从入门到专题提高，按路径推进练习与复习。", '<a class="ol-button primary" href="/training/new">创建题单</a>')}
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-category-cards">
      <button class="active">全部题单</button><button>入门路径</button><button>算法专题</button><button>竞赛真题</button>
    </div>
    <div class="ol-training-grid">${cards || empty("暂无题单", "创建第一个训练路径。", "/training/new", "创建题单")}</div>
  </div>`;
  return { content, title: "训练题单" };
}

export function trainingDetailPage({ training, error = null }) {
  if (!training) {
    return {
      content: `<div class="ol-standalone">${empty("题单不存在", error ?? "没有找到该题单。", "/training/list", "返回训练")}</div>`,
      title: "训练题单",
    };
  }
  const content = `<div class="ol-content-wide">
    <div class="ol-detail-hero">
      <div class="ol-eyebrow">TRAINING PLAN · ${escapeHtml(training.slug)}</div>
      <h1>${escapeHtml(training.title)}</h1>
      <p>${escapeHtml(plainText(training.description, 240))}</p>
      <div class="ol-detail-stats"><span><b>${training.problemCount}</b> 题目</span><span><b>${training.progressPercent}%</b> 完成</span><span>${difficulty(training.difficulty)}</span></div>
      <a class="ol-button primary" href="/problem/list">开始训练</a>
    </div>
  </div>`;
  return { content, title: training.title };
}

export function recordListPage({ records, error = null, user = null, query = {} }) {
  const items = records?.items ?? [];
  if (!user) {
    return {
      content: `<div class="ol-content-wide">${pageIntro("评测记录", "登录后查看自己的提交、状态和测试点详情。")}<div class="l-card">${empty("登录以查看评测记录", "未登录时不会展示他人的非公开代码。", "/login?next=/record/list", "登录")}</div></div>`,
      title: "评测记录",
    };
  }
  const rows = items
    .map(
      (record) => `<a class="ol-table-row ol-record-row" href="/record/${attr(record.id)}">
        <div>${statusBadge(record.status)}</div>
        <div class="ol-record-problem"><b>${escapeHtml(record.problemSlug)}</b><span>${escapeHtml(record.problemTitle)}</span></div>
        <div>${escapeHtml(record.language)}</div>
        <div>${record.score}</div>
        <div>${formatDate(record.createdAt, { dateStyle: "short", timeStyle: "short" })}</div>
      </a>`,
    )
    .join("");
  const content = `<div class="ol-content-wide">
    ${pageIntro("评测记录", "查看提交状态，进入详情检查编译输出与逐测试点结果。", `<a class="ol-button primary" href="/problem/list">继续做题</a>`)}
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <form class="l-card ol-filter-card" method="get" action="/record/list">
      <div class="ol-filter-grid">
        <label>题目编号<input name="problem" value="${attr(query.problem ?? "")}" placeholder="例如 A1000"></label>
        <button class="ol-button primary" type="submit">搜索记录</button>
        <a class="ol-button" href="/record/list">重置</a>
      </div>
    </form>
    <div class="l-card ol-table-card">
      <div class="ol-card-head"><div>共 <span class="ol-count">${items.length}</span> 条记录</div><div class="ol-key">自动刷新状态</div></div>
      ${
        items.length
          ? `<div class="ol-table"><div class="ol-table-head ol-record-row"><div>状态</div><div>题目</div><div>语言</div><div>分数</div><div>提交时间</div></div>${rows}</div>`
          : empty("还没有评测记录", "完成第一次提交后，结果会显示在这里。", "/problem/A1000", "做一道题")
      }
    </div>
  </div>`;
  return { content, title: "评测记录" };
}

export function recordDetailPage({ record, error = null }) {
  if (!record) {
    return {
      content: `<div class="ol-standalone">${empty("记录不存在", error ?? "没有找到该评测记录。", "/record/list", "返回记录")}</div>`,
      title: "评测记录",
    };
  }
  const cases = (record.cases ?? [])
    .map(
      (testCase) => `<div class="ol-case-row">
        <b>#${testCase.ordinal}</b>
        ${statusBadge(testCase.status)}
        <span>${testCase.timeMs} ms</span>
        <span>${testCase.memoryKb} KB</span>
        <span>${testCase.points} 分</span>
      </div>`,
    )
    .join("");
  const content = `<div class="ol-content-wide" data-record-id="${attr(record.id)}">
    <div class="ol-record-hero">
      <div><div class="ol-eyebrow">SUBMISSION ${escapeHtml(record.id.slice(0, 8))}</div><h1>${escapeHtml(record.problemSlug)} · ${escapeHtml(record.problemTitle)}</h1></div>
      ${statusBadge(record.status)}
    </div>
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-record-stats">
      <div class="l-card"><span>得分</span><b>${record.score}</b></div>
      <div class="l-card"><span>语言</span><b>${escapeHtml(record.language)}</b></div>
      <div class="l-card"><span>提交时间</span><b>${formatDate(record.createdAt, { dateStyle: "short", timeStyle: "medium" })}</b></div>
      <div class="l-card"><span>完成时间</span><b>${formatDate(record.finishedAt, { dateStyle: "short", timeStyle: "medium" })}</b></div>
    </div>
    <div class="ol-two-column">
      <section class="l-card">
        <h2 class="lfe-h2">测试点</h2>
        <div class="ol-case-list" data-case-list>${cases || '<p class="ol-muted">评测尚未完成，页面会自动刷新。</p>'}</div>
      </section>
      <section class="l-card">
        <h2 class="lfe-h2">编译输出</h2>
        <pre class="lfe-code ol-compile-output">${escapeHtml(record.compileOutput || "无编译输出")}</pre>
      </section>
    </div>
    <section class="l-card ol-source-card">
      <div class="ol-card-head"><h2 class="lfe-h2">源代码</h2><span class="ol-muted">仅本人和审核角色可见</span></div>
      <pre class="lfe-code"><code>${escapeHtml(record.sourceCode ?? "源代码不可见")}</code></pre>
    </section>
    <div class="ol-inline-actions"><a class="ol-button" href="/record/list">返回记录</a><a class="ol-button primary" href="/problem/${attr(record.problemSlug)}">再次挑战</a></div>
  </div>`;
  return { content, title: `记录 ${record.problemSlug}`, pending: ["queued", "judging", "compiling", "running"].includes(record.status) };
}

export function courseListPage({ courses, error = null }) {
  const items = courses?.items ?? [];
  const cards = items
    .map(
      (course) => `<a class="ol-course-card" href="/class/${attr(course.slug)}">
        <div class="ol-course-cover"><span>${escapeHtml(course.teacherName)}</span><b>${course.lessonCount}</b></div>
        <div class="ol-course-body">
          <span class="ol-tag">${course.accessMode === "free" ? "免费" : "课程权益"}</span>
          <h3>${escapeHtml(course.title)}</h3>
          <p>${escapeHtml(course.summary)}</p>
          <div class="ol-course-meta"><span>${escapeHtml(course.teacherName)}</span><span>${course.lessonCount} 课时</span>${difficulty(course.difficulty)}</div>
        </div>
      </a>`,
    )
    .join("");
  const content = `<div class="ol-content-wide ol-class-page">
    <div class="ol-class-hero">
      <div><div class="ol-eyebrow">OPENLUOGU CLASS</div><h1>系统学习，而不只是刷题</h1><p>课程、章节、练习和进度统一管理，默认支持免费课程与可插拔课程权益。</p><a class="ol-button primary" href="#course-list">浏览课程</a></div>
      <div class="ol-class-art"><span>ALGO</span><b>01</b></div>
    </div>
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-section-title" id="course-list"><h2>全部课程</h2><span>${items.length} 门公开课程</span></div>
    <div class="ol-course-grid">${cards || empty("还没有课程", "教师创建课程后会显示在这里。", "/", "返回首页")}</div>
  </div>`;
  return { content, title: "网校" };
}

export function courseDetailPage({ course, error = null }) {
  if (!course) {
    return {
      content: `<div class="ol-standalone">${empty("课程不存在", error ?? "没有找到该课程。", "/class", "返回网校")}</div>`,
      title: "网校",
    };
  }
  const content = `<div class="ol-content-wide ol-class-page">
    <div class="ol-course-detail">
      <div class="ol-course-detail-cover"><span>${escapeHtml(course.slug.slice(0, 3).toUpperCase())}</span></div>
      <div class="ol-course-detail-copy">
        <div class="ol-eyebrow">OPENLUOGU CLASS · ${escapeHtml(course.accessMode.toUpperCase())}</div>
        <h1>${escapeHtml(course.title)}</h1>
        <p>${escapeHtml(course.summary)}</p>
        <div class="ol-course-meta"><span>${escapeHtml(course.teacherName)}</span><span>${course.lessonCount} 课时</span>${difficulty(course.difficulty)}</div>
        <div class="ol-inline-actions"><button class="ol-button primary" data-coming-soon="课程学习">开始学习</button><a class="ol-button" href="/class">返回课程目录</a></div>
      </div>
    </div>
    <div class="ol-two-column">
      <section class="l-card"><h2 class="lfe-h2">课程介绍</h2><p class="ol-prose">${escapeHtml(course.summary)}</p><h3 class="lfe-h3">你将学到</h3><ul class="ol-check-list"><li>核心算法与数据结构</li><li>从样例到复杂边界的分析方法</li><li>可复用的竞赛代码模板</li></ul></section>
      <aside class="l-card"><h3 class="lfe-h3">课程信息</h3><div class="ol-summary-row"><span>教师</span><b>${escapeHtml(course.teacherName)}</b></div><div class="ol-summary-row"><span>课时</span><b>${course.lessonCount}</b></div><div class="ol-summary-row"><span>访问</span><b>${course.accessMode === "free" ? "免费" : "需课程权益"}</b></div></aside>
    </div>
  </div>`;
  return { content, title: course.title };
}

export function helpListPage({ articles, error = null }) {
  const items = articles?.items ?? [];
  const grouped = new Map();
  for (const item of items) {
    const group = grouped.get(item.category) ?? [];
    group.push(item);
    grouped.set(item.category, group);
  }
  const sections = [...grouped.entries()]
    .map(
      ([category, entries]) => `<section class="ol-help-section">
        <h2>${escapeHtml(category)}</h2>
        <div class="ol-help-grid">${entries
          .map(
            (item) => `<a href="/help-center/${attr(item.slug)}"><strong>${escapeHtml(item.title)}</strong><span>更新于 ${formatDate(item.updatedAt)}</span></a>`,
          )
          .join("")}</div>
      </section>`,
    )
    .join("");
  const content = `<div class="ol-docs-page">
    <div class="ol-docs-hero">
      <div class="ol-eyebrow">OPENLUOGU HELP CENTER</div>
      <h1>需要什么帮助？</h1>
      <p>从账号安全、判题说明到社区规则，这里是 OpenLuogu 的统一帮助中心。</p>
      <form class="ol-help-search" method="get" action="/help-center"><input name="q" placeholder="搜索帮助文档"><button class="ol-button primary">搜索</button></form>
    </div>
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-help-layout">
      <aside><a class="active" href="/help-center">全部文档</a><a href="/ticket">提交工单</a><a href="/help-center/rules/community/">社区规则</a><a href="/api">API 文档</a></aside>
      <div>${sections || empty("暂无帮助文档", "管理员可在此发布帮助内容。", "/ticket", "创建工单")}</div>
    </div>
  </div>`;
  return { content, title: "帮助中心" };
}

export function helpDetailPage({ article, error = null }) {
  if (!article) {
    return {
      content: `<div class="ol-standalone">${empty("帮助文档不存在", error ?? "没有找到该帮助文档。", "/help-center", "返回帮助中心")}</div>`,
      title: "帮助中心",
    };
  }
  const content = `<div class="ol-docs-page">
    <div class="ol-help-layout ol-help-detail">
      <aside><a href="/help-center">← 返回帮助中心</a><a href="/ticket">提交工单</a><a href="/api">API 文档</a></aside>
      <article class="l-card ol-article-card">
        <div class="ol-article-head"><span class="ol-tag">${escapeHtml(article.category)}</span><h1>${escapeHtml(article.title)}</h1><p>最后更新 ${formatDate(article.updatedAt, { dateStyle: "long" })}</p></div>
        <div class="lfe-marked-wrap"><div class="lfe-marked">${renderMarkdown(article.bodyMd)}</div></div>
      </article>
    </div>
  </div>`;
  return { content, title: article.title };
}

export function authPage({ mode, next = "/", user = null }) {
  if (user) {
    return {
      content: `<div class="ol-standalone"><div class="l-card ol-login-callout"><div><strong>你已登录为 ${escapeHtml(user.displayName)}</strong><p>可以继续浏览题库或返回工作台。</p></div><a class="ol-button primary" href="/">返回首页</a></div></div>`,
      title: "账号",
    };
  }
  const login = mode === "login";
  const content = `<div class="ol-auth-page">
    <div class="ol-auth-story">
      <div class="ol-eyebrow">OPENLUOGU ACCOUNT</div>
      <h1>${login ? "欢迎回来" : "创建你的学习档案"}</h1>
      <p>一个账号贯通评测、比赛、社区、训练、课程与开放 API。</p>
      <div class="ol-auth-points"><span><b>Rust</b> 隔离判题</span><span><b>11</b> 种语言</span><span><b>MIT</b> 开源</span></div>
    </div>
    <form class="l-card ol-auth-card" data-auth-form data-mode="${mode}" data-next="${attr(next)}">
      <h2 class="lfe-h2">${login ? "登录账号" : "注册账号"}</h2>
      <p class="ol-muted">${login ? "使用用户名或邮箱登录。" : "用户名仅允许 3–24 位字母、数字和下划线。"}</p>
      ${
        login
          ? `<label>用户名或邮箱<input name="account" autocomplete="username" required></label>`
          : `<label>用户名<input name="handle" autocomplete="username" required minlength="3" maxlength="24"></label>
             <label>显示名称<input name="displayName" autocomplete="name" maxlength="60"></label>
             <label>邮箱（可选）<input name="email" type="email" autocomplete="email"></label>`
      }
      <label>密码<input name="password" type="password" autocomplete="${login ? "current-password" : "new-password"}" required minlength="8"></label>
      <div class="ol-form-message" data-form-message></div>
      <button class="ol-button primary ol-block" type="submit">${login ? "登录" : "注册并登录"}</button>
      <div class="ol-auth-switch">${login ? `还没有账号？<a href="/register?next=${encodeURIComponent(next)}">立即注册</a>` : `已有账号？<a href="/login?next=${encodeURIComponent(next)}">直接登录</a>`}</div>
    </form>
  </div>`;
  return { content, title: login ? "登录" : "注册" };
}

export function adminPage({ stats, users, error = null, user }) {
  if (!user || user.role !== "admin") {
    return {
      content: `<div class="ol-standalone">${empty("需要管理员权限", "服务端已拒绝无权访问。", "/login?next=/admin", "使用管理员登录")}</div>`,
      title: "管理后台",
    };
  }
  const userRows = (users?.items ?? [])
    .map(
      (item) => `<div class="ol-admin-user-row">
        <div class="ol-admin-user"><span class="ol-admin-avatar">${escapeHtml((item.displayName || item.handle).slice(0, 1).toUpperCase())}</span><div><b>${escapeHtml(item.displayName)}</b><span>@${escapeHtml(item.handle)}</span></div></div>
        <div>${escapeHtml(item.email ?? "—")}</div>
        <div><span class="ol-role" data-role="${attr(item.role)}">${escapeHtml(item.role)}</span></div>
        <div>${escapeHtml(item.status)}</div>
        <div>${formatDate(item.createdAt, { dateStyle: "short" })}</div>
      </div>`,
    )
    .join("");
  const content = `<div class="ol-admin-layout">
    <aside class="ol-admin-nav">
      <div class="ol-admin-brand">OpenLuogu <span>ADMIN</span></div>
      <a class="active" href="/admin">概览</a><a href="/admin#users">用户</a><a href="/admin#problems">题目</a><a href="/admin#judge">判题</a><a href="/admin#content">内容</a><a href="/admin#settings">设置</a>
      <div class="ol-admin-back"><a href="/">← 返回站点</a></div>
    </aside>
    <div class="ol-admin-main">
      <div class="ol-admin-head"><div><div class="ol-eyebrow">SYSTEM OVERVIEW</div><h1>管理后台</h1><p>沿用前台镜像的字体、卡片、表格、按钮与密度。</p></div><a class="ol-button" href="/api/v1/openapi.json">OpenAPI</a></div>
      ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
      <div class="ol-admin-stats">
        <div class="l-card"><span>注册用户</span><b>${stats?.users ?? "—"}</b><small>身份与权限</small></div>
        <div class="l-card"><span>公开题目</span><b>${stats?.problems ?? "—"}</b><small>题库版本</small></div>
        <div class="l-card"><span>累计提交</span><b>${stats?.submissions ?? "—"}</b><small>评测记录</small></div>
        <div class="l-card"><span>队列任务</span><b>${stats?.queued ?? "—"}</b><small>Rust Judge</small></div>
      </div>
      <section class="l-card ol-admin-table" id="users">
        <div class="ol-card-head"><div><h2 class="lfe-h2">用户管理</h2><p>角色与权限最终由 Rust API 强制校验。</p></div><a class="ol-button small" href="/api/v1/admin/users">查看 API</a></div>
        <div class="ol-admin-users">
          <div class="ol-admin-user-head"><div>用户</div><div>邮箱</div><div>角色</div><div>状态</div><div>注册时间</div></div>
          ${userRows}
        </div>
      </section>
      <div class="ol-two-column">
        <section class="l-card" id="judge"><h3 class="lfe-h3">判题服务</h3><div class="ol-service-row"><span class="ol-live-dot"></span><div><b>Worker 队列</b><p>租约、心跳、超时恢复和幂等结果回传已启用。</p></div></div></section>
        <section class="l-card" id="settings"><h3 class="lfe-h3">系统设置</h3><p class="ol-muted">支付与外站登录默认关闭；环境变量缺省值保持安全。</p><button class="ol-button" data-coming-soon="设置编辑">打开设置</button></section>
      </div>
    </div>
  </div>`;
  return { content, title: "管理后台" };
}

export function ticketPage({ user, error = null }) {
  const content = `<div class="ol-content-wide">
    ${pageIntro("帮助工单", "描述具体问题，管理员会在后台处理并回复。", '<a class="ol-button" href="/help-center">先看帮助文档</a>')}
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-two-column">
      <form class="l-card ol-form-card" data-ticket-form>
        <h2 class="lfe-h2">新建工单</h2>
        ${
          user
            ? `<label>问题分类<select name="category"><option>账号与登录</option><option>判题问题</option><option>内容审核</option><option>产品建议</option><option>其他</option></select></label>
               <label>标题<input name="subject" required minlength="4" maxlength="120" placeholder="用一句话描述问题"></label>
               <label>详细说明<textarea name="details" rows="7" placeholder="补充复现步骤、题号或提交 ID"></textarea></label>
               <div class="ol-form-message" data-form-message></div>
               <button class="ol-button primary" type="submit">提交工单</button>`
            : `<div class="ol-login-callout"><div><strong>请先登录</strong><p>工单需要关联账号以便回复。</p></div><a class="ol-button primary" href="/login?next=/ticket">登录</a></div>`
        }
      </form>
      <aside class="l-card ol-action-card"><h3 class="lfe-h3">工单说明</h3><ol class="ol-number-list"><li>先搜索帮助中心。</li><li>一个工单只描述一个问题。</li><li>不要粘贴密码、Cookie 或令牌。</li><li>管理员回复会显示在账号通知中。</li></ol></aside>
    </div>
  </div>`;
  return { content, title: "帮助工单" };
}

export function apiDocsPage({ user, error = null }) {
  const endpoints = [
    ["GET", "/api/v1/problems", "题目列表"],
    ["GET", "/api/v1/problems/{slug}", "题目详情"],
    ["POST", "/api/v1/problems/{slug}/submissions", "创建提交"],
    ["GET", "/api/v1/submissions/{id}", "评测详情"],
    ["GET", "/api/v1/contests", "比赛列表"],
    ["GET", "/api/v1/discussions", "讨论列表"],
    ["GET", "/api/v1/articles", "文章列表"],
    ["GET", "/api/v1/trainings", "训练题单"],
    ["GET", "/api/v1/courses", "课程列表"],
    ["GET", "/api/v1/help/articles", "帮助文档"],
  ];
  const content = `<div class="ol-docs-page">
    <div class="ol-docs-hero"><div class="ol-eyebrow">OPEN API · v1</div><h1>开放 API</h1><p>所有公开接口统一使用 JSON、游标分页和稳定错误码。浏览器会话写入接口带 CSRF 校验。</p><div class="ol-inline-actions"><a class="ol-button primary" href="/api/v1/openapi.json">下载 OpenAPI</a><a class="ol-button" href="/api/v1/meta">查看元数据</a></div></div>
    ${error ? `<div class="ol-banner danger">${escapeHtml(error)}</div>` : ""}
    <div class="ol-help-layout">
      <aside><a class="active" href="#endpoints">接口目录</a><a href="#auth">认证</a><a href="#errors">错误格式</a><a href="/help-center">帮助中心</a></aside>
      <div>
        <section class="l-card" id="endpoints"><h2 class="lfe-h2">接口目录</h2><div class="ol-api-list">${endpoints.map(([method, route, title]) => `<a href="${attr(route.replace("{slug}", "A1000").replace("{id}", "00000000-0000-0000-0000-000000000000"))}"><span data-method="${method}">${method}</span><code>${escapeHtml(route)}</code><b>${title}</b></a>`).join("")}</div></section>
        <section class="l-card" id="auth"><h2 class="lfe-h2">认证</h2><p>浏览器使用 HttpOnly Cookie；第三方客户端应使用作用域 Personal Access Token。当前 v0.1 已提供会话 API，令牌与 Webhook 属于后续路线图。</p><pre class="lfe-code">curl http://127.0.0.1:8080/api/v1/problems</pre></section>
        <section class="l-card" id="errors"><h2 class="lfe-h2">错误格式</h2><pre class="lfe-code">{ "error": { "code": "PROBLEM_NOT_FOUND", "message": "题目不存在", "details": {}, "requestId": "…" } }</pre></section>
        <div class="ol-banner">登录状态：${user ? `${escapeHtml(user.displayName)}（${escapeHtml(user.role)}）` : "游客"}。管理 API 仍会在 Rust 服务端校验角色。</div>
      </div>
    </div>
  </div>`;
  return { content, title: "开放 API" };
}

export function userPage({ user }) {
  if (!user) {
    return {
      content: `<div class="ol-content-wide">${pageIntro("个人中心", "登录后查看学习进度、提交与账号设置。")}<div class="l-card">${empty("尚未登录", "登录后可访问个人中心。", "/login?next=/user", "登录")}</div></div>`,
      title: "个人中心",
    };
  }
  const content = `<div class="ol-content-wide">
    <div class="ol-profile-hero"><div class="ol-profile-avatar">${escapeHtml(user.displayName.slice(0, 1).toUpperCase())}</div><div><div class="ol-eyebrow">${escapeHtml(user.role.toUpperCase())}</div><h1>${escapeHtml(user.displayName)}</h1><p>@${escapeHtml(user.handle)} · OpenLuogu ID ${escapeHtml(user.id.slice(0, 8))}</p></div><button class="ol-button" data-logout>退出登录</button></div>
    <div class="ol-profile-grid"><a class="l-card" href="/record/list"><span>评测记录</span><b>查看提交与测试点</b></a><a class="l-card" href="/training/list"><span>训练进度</span><b>继续学习路径</b></a><a class="l-card" href="/ticket"><span>帮助工单</span><b>联系站点管理员</b></a>${user.role === "admin" ? '<a class="l-card" href="/admin"><span>管理后台</span><b>系统与用户管理</b></a>' : ""}</div>
  </div>`;
  return { content, title: user.displayName };
}

export function notFoundPage(pathname) {
  return {
    content: `<div class="ol-standalone">${empty("页面不存在", `没有找到 ${pathname}。`, "/", "返回首页")}</div>`,
    title: "页面不存在",
  };
}
