import { afterEach, describe, expect, it, vi } from "vitest";

import {
  commerceApiRequest,
  CommerceApiError,
} from "../lib/commerce-api.js";

describe("commerceApiRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("forwards the user's bearer token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await commerceApiRequest("/api/restaurants", "test-token");

    const [, options] = fetchMock.mock.calls[0];

    expect(options.headers.get("Authorization")).toBe(
      "Bearer test-token",
    );
    expect(options.headers.get("Accept")).toBe("application/json");
  });

  it("returns parsed JSON from successful responses", async () => {
    const payload = {
      success: true,
      data: { restaurants: [] },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(payload), { status: 200 }),
      ),
    );

    const result = await commerceApiRequest("/api/restaurants", "test-token");

    expect(result).toEqual(payload);
  });

  it("sets JSON content type when a request body is provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await commerceApiRequest("/api/cart/items", "test-token", {
      method: "POST",
      body: JSON.stringify({ dishId: "D0001", quantity: 1 }),
    });

    const [, options] = fetchMock.mock.calls[0];

    expect(options.headers.get("Content-Type")).toBe("application/json");
  });

  it("throws CommerceApiError for unsuccessful responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "NOT_FOUND" },
          }),
          { status: 404 },
        ),
      ),
    );

    try {
      await commerceApiRequest("/api/restaurants/INVALID", "test-token");
      throw new Error("Expected request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(CommerceApiError);

      if (error instanceof CommerceApiError) {
        expect(error.status).toBe(404);
        expect(error.response).toEqual({
          success: false,
          error: { code: "NOT_FOUND" },
        });
      }
    }
  });

  it("rejects paths that do not start with /", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      commerceApiRequest("api/restaurants", "test-token"),
    ).rejects.toThrow("Commerce API path must start with /");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects missing access tokens", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      commerceApiRequest("/api/restaurants", " "),
    ).rejects.toThrow("User access token is required");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves non-JSON error responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("Internal server error", { status: 500 }),
      ),
    );

    await expect(
      commerceApiRequest("/api/restaurants", "test-token"),
    ).rejects.toMatchObject({
      status: 500,
      response: "Internal server error",
    });
  });
});
