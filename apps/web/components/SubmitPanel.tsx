"use client";

import { CodeEditor, Button } from "@openluogu/ui";
import { useState } from "react";

export function SubmitPanel({
  slug,
  loggedIn,
}: {
  slug: string;
  loggedIn: boolean;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  async function submit(formData: FormData) {
    if (!loggedIn) {
      window.location.href = "/login";
      return;
    }
    setBusy(true);
    setMessage(null);
    setSubmissionId(null);
    try {
      const meResponse = await fetch("/api/v1/me", { credentials: "include" });
      const me = (await meResponse.json()) as {
        csrfToken?: string;
        user?: unknown;
      };
      if (!meResponse.ok || !me.csrfToken) {
        throw new Error("登录状态已失效，请重新登录");
      }
      const response = await fetch(
        `/api/v1/problems/${encodeURIComponent(slug)}/submissions`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "content-type": "application/json",
            "x-csrf-token": me.csrfToken,
            "idempotency-key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            language: String(formData.get("language")),
            sourceCode: String(formData.get("sourceCode")),
          }),
        },
      );
      const payload = (await response.json()) as {
        id?: string;
        error?: { message?: string };
      };
      if (!response.ok || !payload.id) {
        throw new Error(payload.error?.message ?? "提交失败");
      }
      setSubmissionId(payload.id);
      setMessage("代码已进入判题队列，正在等待真实评测结果。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "提交失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
    >
      <CodeEditor />
      <div className="ol-row ol-spread" style={{ marginTop: 14 }}>
        <span className="ol-muted ol-small">
          {loggedIn ? "CSRF 保护已启用" : "登录后可提交代码"}
        </span>
        <Button type="submit" disabled={busy || !loggedIn}>
          {busy ? "提交中…" : "提交评测"}
        </Button>
      </div>
      {message ? (
        <div
          className={`ol-notice ol-submit-result ${
            submissionId ? "" : "ol-notice-error"
          }`}
          role="status"
        >
          {message}
          {submissionId ? (
            <a href={`/record/${submissionId}`} style={{ marginLeft: 10 }}>
              查看评测 →
            </a>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
