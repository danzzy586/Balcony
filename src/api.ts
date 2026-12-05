import type { State } from "../shared/types.ts";
export class RequestError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}
export async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    csrf?: string;
    key?: string;
  } = {},
): Promise<T> {
  try {
    const response = await fetch("/api" + path, {
      method: options.method || "GET",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.csrf ? { "X-CSRF-Token": options.csrf } : {}),
        ...(options.key ? { "Idempotency-Key": options.key } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const data = await response.json();
    if (!response.ok)
      throw new RequestError(
        data.error || "Не удалось выполнить действие.",
        data.code || "SERVER",
      );
    return data as T;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(
      "Нет соединения. Ваши данные формы сохранены. Проверьте сеть и повторите действие.",
      "NETWORK",
    );
  }
}
export const loadState = () => request<State>("/bootstrap");

export function requestKey(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
