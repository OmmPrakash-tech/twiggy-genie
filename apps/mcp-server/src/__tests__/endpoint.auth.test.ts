import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { createApp } from "../app.js";

describe("MCP endpoint authentication", () => {
  const app = createApp();
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = app.listen(0, "127.0.0.1");

    await new Promise<void>((resolve) => {
      server.once("listening", resolve);
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  });

  it("rejects requests without an authorization header", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "GET",
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain("Bearer");

    const body = await response.json();

    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects malformed authorization headers", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "GET",
      headers: {
        Authorization: "Basic invalid-token",
      },
    });

    expect(response.status).toBe(401);

    const body = await response.json();

    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects an empty bearer token", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "GET",
      headers: {
        Authorization: "Bearer ",
      },
    });

    expect(response.status).toBe(401);
  });

  it("keeps the health endpoint publicly accessible", async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.service).toBe("twiggy-genie-mcp");
  });
});
