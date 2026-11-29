"use client";

import { Button } from "@openluogu/ui";
import { useState } from "react";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(formData: FormData) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          account: formData.get("account"),
          password: formData.get("password"),
        }),
      });
      const payload = (await response.json()) as {
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(payload.error?.message ?? "登录失败");
      window.location.href = "/";
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "登录失败");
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
        <span>用户名或邮箱</span>
        <input name="account" autoComplete="username" required />
      </label>
      <label className="ol-field">
        <span>密码</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error ? <div className="ol-notice ol-notice-error">{error}</div> : null}
      <Button type="submit" disabled={busy}>
        {busy ? "登录中…" : "登录"}
      </Button>
      <p className="ol-muted ol-small">
        还没有账号？<a href="/register">创建账号</a>
      </p>
    </form>
  );
}
