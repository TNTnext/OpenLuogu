(() => {
  "use strict";

  const bootstrapNode = document.getElementById("openluogu-bootstrap");
  let bootstrap = {
    pathname: window.location.pathname,
    query: {},
    user: null,
    csrfToken: null,
    recordId: null,
    pending: false,
  };
  try {
    if (bootstrapNode) bootstrap = JSON.parse(bootstrapNode.textContent || "{}");
  } catch {
    // The server still renders a usable page if bootstrap parsing fails.
  }

  const toast = document.createElement("div");
  toast.className = "ol-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.append(toast);

  let toastTimer;
  function notify(message, tone = "default") {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.classList.add("show");
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function safeRedirect(value, fallback = "/") {
    return typeof value === "string" &&
      value.startsWith("/") &&
      !value.startsWith("//")
      ? value
      : fallback;
  }

  async function apiFetch(route, options = {}) {
    const headers = new Headers(options.headers);
    headers.set("accept", "application/json");
    if (options.body) headers.set("content-type", "application/json");
    if (options.method && options.method !== "GET") {
      const csrf = bootstrap.csrfToken;
      if (csrf) headers.set("x-csrf-token", csrf);
    }
    const response = await fetch(route, {
      ...options,
      headers,
      credentials: "same-origin",
    });
    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { message: text };
    }
    if (!response.ok) {
      const error = new Error(
        payload?.error?.message ??
          payload?.message ??
          `请求失败 (${response.status})`,
      );
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  function formMessage(form, message, tone = "") {
    const node = form.querySelector("[data-form-message]");
    if (!node) return;
    node.textContent = message;
    node.className = `ol-form-message ${tone}`.trim();
  }

  function setBusy(form, busy, label) {
    const button = form.querySelector('button[type="submit"]');
    if (!button) return;
    button.disabled = busy;
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.textContent = label;
    } else if (button.dataset.originalLabel) {
      button.textContent = button.dataset.originalLabel;
      delete button.dataset.originalLabel;
    }
  }

  function formPayload(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function buildUserMenu() {
    if (!bootstrap.user) return;
    const avatar = document.querySelector(".top-bar .user-nav .avatar");
    if (!avatar) return;
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "ol-user-menu-trigger";
    trigger.title = "账号菜单";
    trigger.setAttribute("aria-label", "打开账号菜单");
    trigger.setAttribute("aria-expanded", "false");
    trigger.textContent = "▾";
    avatar.after(trigger);

    const menu = document.createElement("div");
    menu.className = "ol-user-menu";
    menu.setAttribute("role", "menu");
    menu.innerHTML = `
      <div class="ol-user-menu-head">
        <b></b><span></span>
      </div>
      <a href="/user" role="menuitem">个人中心</a>
      <a href="/record/list" role="menuitem">评测记录</a>
      <a href="/ticket" role="menuitem">帮助工单</a>
      ${
        bootstrap.user.role === "admin"
          ? '<a href="/admin" role="menuitem">管理后台</a>'
          : ""
      }
      <hr>
      <button type="button" data-logout role="menuitem">退出登录</button>`;
    menu.querySelector("b").textContent = bootstrap.user.displayName;
    menu.querySelector("span").textContent = `@${bootstrap.user.handle}`;
    document.body.append(menu);

    const close = () => {
      menu.classList.remove("show");
      trigger.setAttribute("aria-expanded", "false");
    };
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      const rect = trigger.getBoundingClientRect();
      menu.style.top = `${Math.round(rect.bottom + 8)}px`;
      menu.style.left = `${Math.round(
        Math.min(rect.right - 178, window.innerWidth - 190),
      )}px`;
      const open = menu.classList.toggle("show");
      trigger.setAttribute("aria-expanded", String(open));
    });
    menu.addEventListener("click", (event) => event.stopPropagation());
    document.addEventListener("click", close);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
    });
  }

  function bindLogout() {
    document.addEventListener("click", async (event) => {
      const target = event.target.closest("[data-logout]");
      if (!target) return;
      event.preventDefault();
      target.setAttribute("aria-busy", "true");
      try {
        await apiFetch("/api/v1/auth/logout", { method: "POST" });
        window.location.assign("/");
      } catch (error) {
        target.removeAttribute("aria-busy");
        notify(error.message || "退出失败，请稍后重试", "error");
      }
    });
  }

  function bindAuth() {
    const form = document.querySelector("[data-auth-form]");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      setBusy(form, true, "处理中…");
      formMessage(form, "");
      const mode = form.dataset.mode;
      const data = formPayload(form);
      try {
        const endpoint =
          mode === "register"
            ? "/api/v1/auth/register"
            : "/api/v1/auth/login";
        const payload = await apiFetch(endpoint, {
          method: "POST",
          body: JSON.stringify(data),
        });
        bootstrap.user = payload.user;
        bootstrap.csrfToken = payload.csrfToken;
        formMessage(form, mode === "register" ? "注册成功，正在进入站点…" : "登录成功，正在跳转…", "success");
        window.location.assign(safeRedirect(form.dataset.next, "/"));
      } catch (error) {
        formMessage(
          form,
          error.status === 401
            ? "用户名或密码不正确"
            : error.status === 409
              ? "用户名或邮箱已被使用"
              : error.message || "操作失败，请稍后重试",
          "error",
        );
        setBusy(form, false);
      }
    });
  }

  const templates = {
    cpp20: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    long long a, b;
    cin >> a >> b;
    cout << a + b << '\\n';
    return 0;
}
`,
    python312: `import sys

def solve() -> None:
    data = list(map(int, sys.stdin.buffer.read().split()))
    if len(data) >= 2:
        print(data[0] + data[1])

if __name__ == "__main__":
    solve()
`,
  };

  function bindEditor() {
    const form = document.querySelector("[data-submit-form]");
    if (!form) return;
    const problem = form.dataset.problem;
    const language = form.querySelector('select[name="language"]');
    const editor = form.querySelector('textarea[name="sourceCode"]');
    if (!language || !editor) return;
    const draftKey = (lang) => `openluogu:draft:${problem}:${lang}`;

    const saveDraft = () => {
      try {
        localStorage.setItem(draftKey(language.value), editor.value);
      } catch {
        // Private-mode storage failures should not block submissions.
      }
    };
    const loadDraft = () => {
      try {
        editor.value = localStorage.getItem(draftKey(language.value)) ?? "";
      } catch {
        editor.value = "";
      }
    };
    loadDraft();
    editor.addEventListener("input", saveDraft);
    language.addEventListener("change", () => {
      saveDraft();
      loadDraft();
    });
    editor.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.setRangeText("    ", start, end, "end");
      saveDraft();
    });
    form.querySelectorAll("[data-editor-template]").forEach((button) => {
      button.addEventListener("click", () => {
        const template = templates[button.dataset.editorTemplate];
        if (!template) return;
        if (editor.value.trim() && !window.confirm("当前草稿将被模板替换，继续吗？")) {
          return;
        }
        editor.value = template;
        saveDraft();
        editor.focus();
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!editor.value.trim()) {
        formMessage(form, "请先输入源代码", "error");
        editor.focus();
        return;
      }
      setBusy(form, true, "提交中…");
      formMessage(form, "");
      try {
        const payload = await apiFetch(
          `/api/v1/problems/${encodeURIComponent(problem)}/submissions`,
          {
            method: "POST",
            body: JSON.stringify({
              language: language.value,
              sourceCode: editor.value,
            }),
            headers: { "idempotency-key": crypto.randomUUID() },
          },
        );
        notify("提交成功，正在进入评测详情…", "success");
        window.location.assign(`/record/${payload.id}`);
      } catch (error) {
        if (error.status === 401) {
          window.location.assign(
            `/login?next=${encodeURIComponent(window.location.pathname)}`,
          );
          return;
        }
        formMessage(form, error.message || "提交失败，请稍后重试", "error");
        setBusy(form, false);
      }
    });
  }

  function bindProblemTabs() {
    const tabs = [...document.querySelectorAll("[data-problem-tab]")];
    if (!tabs.length) return;
    const panels = new Map(
      [...document.querySelectorAll("[data-problem-panel]")].map((panel) => [
        panel.dataset.problemPanel,
        panel,
      ]),
    );
    if (!panels.size) return;

    const activate = (name, focus = true) => {
      const selected = panels.has(name) ? name : "description";
      for (const tab of tabs) {
        const active = tab.dataset.problemTab === selected;
        tab.classList.toggle("selected", active);
        tab.setAttribute("aria-selected", String(active));
        tab.setAttribute("tabindex", active ? "0" : "-1");
        if (active && focus) tab.focus();
      }
      for (const [panelName, panel] of panels) {
        panel.hidden = panelName !== selected;
      }
      const hash = selected === "submit" ? "#submit" : "";
      if (window.location.hash !== hash) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}${hash}`,
        );
      }
    };

    for (const tab of tabs) {
      tab.addEventListener("click", () => activate(tab.dataset.problemTab));
      tab.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        activate(tab.dataset.problemTab);
      });
    }

    activate(
      window.location.hash === "#submit" ? "submit" : "description",
      false,
    );
  }

  function bindRecordPolling() {
    if (!bootstrap.pending || !bootstrap.recordId) return;
    let stopped = false;
    let attempts = 0;
    const poll = async () => {
      if (stopped || document.hidden) return;
      attempts += 1;
      try {
        const record = await apiFetch(
          `/api/v1/submissions/${encodeURIComponent(bootstrap.recordId)}`,
        );
        if (!["queued", "judging", "compiling", "running"].includes(record.status)) {
          stopped = true;
          window.location.reload();
          return;
        }
      } catch {
        if (attempts > 10) {
          stopped = true;
          notify("评测状态刷新失败，请手动刷新页面", "error");
          return;
        }
      }
      if (!stopped) window.setTimeout(poll, Math.min(1000 + attempts * 250, 4000));
    };
    window.setTimeout(poll, 1200);
  }

  function bindTicketForm() {
    const form = document.querySelector("[data-ticket-form]");
    if (!form || !bootstrap.user) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = formPayload(form);
      setBusy(form, true, "提交中…");
      formMessage(form, "");
      try {
        const payload = await apiFetch("/api/v1/tickets", {
          method: "POST",
          body: JSON.stringify({
            subject: data.subject,
            category: data.category,
            details: data.details,
          }),
          headers: { "idempotency-key": crypto.randomUUID() },
        });
        form.reset();
        formMessage(form, `工单已提交，编号 ${String(payload.id).slice(0, 8)}`, "success");
      } catch (error) {
        formMessage(form, error.message || "工单提交失败", "error");
      } finally {
        setBusy(form, false);
      }
    });
  }

  function bindMiscellaneous() {
    document.querySelectorAll("[data-copy-link]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          notify("链接已复制", "success");
        } catch {
          notify("复制失败，请从地址栏复制", "error");
        }
      });
    });
    document.querySelectorAll("[data-coming-soon]").forEach((button) => {
      button.addEventListener("click", () => {
        notify(`${button.dataset.comingSoon}将在正式版本中开放`, "info");
      });
    });
    document.querySelectorAll("[data-coming-soon-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        notify(`${form.dataset.comingSoonForm}将在正式版本中开放`, "info");
      });
    });
    document.querySelectorAll(".ol-filter-tabs").forEach((tabs) => {
      tabs.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        tabs.querySelectorAll("button").forEach((item) => item.classList.remove("active"));
        button.classList.add("active");
      });
    });
    const current = new URL(window.location.href);
    document.querySelectorAll(".sidebar a[href]").forEach((link) => {
      try {
        const target = new URL(link.href, window.location.origin);
        if (target.pathname === current.pathname) {
          link.closest("li")?.classList.add("active");
        }
      } catch {
        // Ignore malformed historical links.
      }
    });
  }

  buildUserMenu();
  bindLogout();
  bindAuth();
  bindEditor();
  bindProblemTabs();
  bindRecordPolling();
  bindTicketForm();
  bindMiscellaneous();
})();
