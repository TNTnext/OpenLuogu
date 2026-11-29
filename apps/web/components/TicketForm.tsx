"use client";

import { Button } from "@openluogu/ui";
import { useState } from "react";

export function TicketForm({ loggedIn }: { loggedIn: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(formData: FormData) {
    if (!loggedIn) {
      window.location.href = "/login";
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const me = (await (await fetch("/api/v1/me", { credentials: "include" })).json()) as {
        csrfToken?: string;
      };
      const response = await fetch("/api/v1/tickets", {
        method: "POST",
        credentials: "include",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": me.csrfToken ?? "",
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          subject: formData.get("subject"),
          category: formData.get("category"),
        }),
      });
      const payload = (await response.json()) as { id?: string; error?: { message?: string } };
      if (!response.ok || !payload.id) throw new Error(payload.error?.message ?? "工单创建失败");
      setMessage(`工单 ${payload.id} 已创建。`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "工单创建失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="ol-form"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
    >
      <label className="ol-field">
        <span>工单标题</span>
        <input name="subject" minLength={4} required />
      </label>
      <label className="ol-field">
        <span>分类</span>
        <select name="category" required>
          <option value="账号">账号</option>
          <option value="评测">评测</option>
          <option value="比赛">比赛</option>
          <option value="课程">课程</option>
          <option value="其他">其他</option>
        </select>
      </label>
      <label className="ol-field">
        <span>详细描述（当前 API 版本仅接收标题与分类）</span>
        <textarea rows={7} disabled placeholder="后续工单消息版本会开放详细正文" />
      </label>
      {message ? <div className="ol-notice">{message}</div> : null}
      <Button type="submit" disabled={busy || !loggedIn}>
        {busy ? "提交中…" : loggedIn ? "创建工单" : "请先登录"}
      </Button>
    </form>
  );
}
