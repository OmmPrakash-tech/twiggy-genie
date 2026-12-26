import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerOrderTools } from "../tools/order.tools.js";

describe("Order MCP tools", () => {
  let client: Client;
  let server: McpServer;

  afterEach(async () => {
    await client?.close();
    await server?.close();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function setup() {
    server = new McpServer({
      name: "order-test",
      version: "1.0.0",
    });

    registerOrderTools(server, "test-access-token");

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    client = new Client({
      name: "order-test-client",
      version: "1.0.0",
    });

    await server.connect(serverTransport);
    await client.connect(clientTransport);
  }

  function mockFetch(payload: unknown) {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), { status: 200 }),
    );

    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("registers all five order tools", async () => {
    await setup();

    const result = await client.listTools();
    const names = result.tools.map((tool) => tool.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "preview_order",
        "confirm_order",
        "get_orders",
        "get_order",
        "cancel_order",
      ]),
    );
  });

  it("creates an order preview without placing an order", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: {
        preview: { total: "343.00" },
        confirmationId: "preview-id",
      },
    });

    const result = await client.callTool({
      name: "preview_order",
      arguments: {},
    });

    expect(result.isError).not.toBe(true);

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/orders/preview");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({});
  });

  it("forwards the confirmation ID and token", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { message: "Order placed successfully" },
    });

    await client.callTool({
      name: "confirm_order",
      arguments: {
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
        confirmationToken: "a".repeat(43),
      },
    });

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/orders/confirm");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
      confirmationToken: "a".repeat(43),
    });
  });

  it("retrieves order history with pagination", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { orders: [] },
    });

    await client.callTool({
      name: "get_orders",
      arguments: { page: 2, limit: 5 },
    });

    const url = String(fetchMock.mock.calls[0][0]);

    expect(url).toContain("/api/orders?");
    expect(url).toContain("page=2");
    expect(url).toContain("limit=5");
  });

  it("retrieves an individual order", async () => {
    await setup();

    const orderId = "e71f9fdb-47e3-4e7e-bd1d-680afa5880c9";
    const fetchMock = mockFetch({
      success: true,
      data: { order: { id: orderId } },
    });

    await client.callTool({
      name: "get_order",
      arguments: { orderId },
    });

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      `/api/orders/${orderId}`,
    );
  });

  it("cancels an order with a reason", async () => {
    await setup();

    const orderId = "e71f9fdb-47e3-4e7e-bd1d-680afa5880c9";
    const fetchMock = mockFetch({
      success: true,
      data: { message: "Order cancelled successfully" },
    });

    await client.callTool({
      name: "cancel_order",
      arguments: {
        orderId,
        reason: "Customer requested cancellation",
      },
    });

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain(`/api/orders/${orderId}/cancel`);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      reason: "Customer requested cancellation",
    });
  });

  it("rejects invalid confirmation tokens before making API requests", async () => {
    await setup();

    const fetchMock = mockFetch({ success: true });

    const result = await client.callTool({
      name: "confirm_order",
      arguments: {
        confirmationId: "79c14fbd-779c-4220-851d-680811b78f00",
        confirmationToken: "short",
      },
    });

    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("propagates Commerce API authentication failures through MCP", async () => {
    await setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Invalid or expired access token",
          },
        }),
        { status: 401 },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await client.callTool({
      name: "get_orders",
      arguments: { page: 1, limit: 10 },
    });

    expect(fetchMock).toHaveBeenCalledOnce();

    const [, options] = fetchMock.mock.calls[0];

    expect(options.headers.get("Authorization")).toBe(
      "Bearer test-access-token",
    );

    expect(result.isError).toBe(true);

    const responseText = result.content
      .filter((item) => item.type === "text")
      .map((item) => item.text)
      .join("\n");

    expect(responseText).toContain("UNAUTHORIZED");
    expect(responseText).toContain("Invalid or expired access token");
  });
});
