"use client";

import { Button } from "@openluogu/ui";
import { useState } from "react";

export function RegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(formData: FormData) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          handle: formData.get("handle"),
          email: formData.get("email") || null,
          password: formData.get("password"),
          displayName: formData.get("displayName") || null,
        }),
      });
      const payload = (await response.json()) as {
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(payload.error?.message ?? "注册失败");
      window.location.href = "/";
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "注册失败");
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
        <span>用户名</span>
        <input name="handle" minLength={3} maxLength={24} autoComplete="username" required />
      </label>
      <label className="ol-field">
        <span>昵称（可选）</span>
        <input name="displayName" maxLength={60} autoComplete="nickname" />
      </label>
      <label className="ol-field">
        <span>邮箱（可选）</span>
        <input name="email" type="email" autoComplete="email" />
      </label>
      <label className="ol-field">
        <span>密码</span>
        <input name="password" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      {error ? <div className="ol-notice ol-notice-error">{error}</div> : null}
      <Button type="submit" disabled={busy}>
        {busy ? "创建中…" : "创建账号"}
      </Button>
      <p className="ol-muted ol-small">
        已有账号？<a href="/login">直接登录</a>
      </p>
    </form>
  );
}
