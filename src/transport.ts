export const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public readonly metadata: {
      code?: string;
      retryable?: boolean;
      retryAfter?: number;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export type CredentialedScope = {
  baseUrl: string;
  onError?: (error: ApiError) => void;
};
// Authentication is explicit: shared transport never reads browser storage.
export async function requestResponse(
  path: string,
  options: RequestInit = {},
  token?: string,
  scope?: CredentialedScope,
): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.delete("Authorization");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${scope?.baseUrl ?? API_URL}${path}`, {
      ...options,
      ...(scope && { credentials: "include", cache: "no-store" }),
      headers,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(
      0,
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  if (!response.ok) {
    let message = `Request failed (${response.status}). Please try again.`;
    const metadata: ApiError["metadata"] = {};
    const retryAfter = response.headers.get("Retry-After");
    if (retryAfter && /^\d+$/.test(retryAfter))
      metadata.retryAfter = Number(retryAfter);
    try {
      const body = await response.json();
      if (typeof body.code === "string") metadata.code = body.code;
      if (typeof body.retryable === "boolean")
        metadata.retryable = body.retryable;
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail))
        message = body.detail
          .map(
            (d: { loc?: string[]; msg?: string }) =>
              `${d.loc?.slice(1).join(".") || "Field"}: ${d.msg}`,
          )
          .join("; ");
    } catch {
      /* Keep the generic message when the response is not JSON. */
    }
    const error = new ApiError(response.status, message, metadata);
    if (!options.signal?.aborted) scope?.onError?.(error);
    throw error;
  }
  return response;
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
  scope?: CredentialedScope,
): Promise<T> {
  const response = await requestResponse(path, options, token, scope);
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}
export const json = (method: string, value?: unknown): RequestInit => ({
  method,
  ...(value === undefined ? {} : { body: JSON.stringify(value) }),
});
