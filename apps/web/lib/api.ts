import { cookies, headers } from "next/headers";
import type { User } from "./types";

const apiOrigin = process.env.OPENLUOGU_API_URL ?? "http://127.0.0.1:8080";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function requestHeaders(): Promise<HeadersInit> {
  const [incoming, cookieStore] = await Promise.all([headers(), cookies()]);
  const requestId = incoming.get("x-request-id");
  const cookie = cookieStore.toString();
  return {
    accept: "application/json",
    ...(cookie ? { cookie } : {}),
    ...(requestId ? { "x-request-id": requestId } : {}),
  };
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${apiOrigin}${path}`, {
    ...init,
    headers: {
      ...(await requestHeaders()),
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `API 请求失败 (${response.status})`;
    try {
      const payload = (await response.json()) as {
        error?: { message?: string };
      };
      message = payload.error?.message ?? message;
    } catch {
      // Keep the stable status message when the upstream response is not JSON.
    }
    throw new ApiRequestError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function safeApiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T | null; error: string | null }> {
  try {
    return { data: await apiRequest<T>(path, init), error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "服务暂时不可用",
    };
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const { data } = await safeApiRequest<{ user: User | null }>("/api/v1/me");
  return data?.user ?? null;
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Shanghai",
  }).format(new Date(value));
}

export function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Shanghai",
  }).format(new Date(value));
}
