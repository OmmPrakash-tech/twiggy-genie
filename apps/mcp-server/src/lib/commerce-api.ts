import { env } from "../config/env.js";

export class CommerceApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly response: unknown,
  ) {
    super(`Commerce API request failed with status ${status}`);
    this.name = "CommerceApiError";
  }
}

export async function commerceApiRequest<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  if (!path.startsWith("/")) {
    throw new Error("Commerce API path must start with /");
  }

  if (!accessToken.trim()) {
    throw new Error("User access token is required");
  }

  const url = new URL(path, env.COMMERCE_API_URL);

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Accept", "application/json");

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const responseText = await response.text();

  let responseData: unknown = null;

  if (responseText) {
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }
  }

  if (!response.ok) {
    throw new CommerceApiError(response.status, responseData);
  }

  return responseData as T;
}
