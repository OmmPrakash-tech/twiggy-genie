import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerCartTools } from "../tools/cart.tools.js";

describe("Cart MCP tools", () => {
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
      name: "cart-test",
      version: "1.0.0",
    });

    registerCartTools(server, "test-access-token");

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    client = new Client({
      name: "cart-test-client",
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

  it("registers all four cart tools", async () => {
    await setup();

    const result = await client.listTools();
    const names = result.tools.map((tool) => tool.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "add_to_cart",
        "update_cart_item",
        "remove_cart_item",
        "clear_cart",
      ]),
    );
  });

  it("adds a dish with the specified quantity", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { item: { dishId: "D0001", quantity: 2 } },
    });

    const result = await client.callTool({
      name: "add_to_cart",
      arguments: { dishId: "D0001", quantity: 2 },
    });

    expect(result.isError).not.toBe(true);

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/cart/items");
    expect(options.method).toBe("POST");
    expect(options.headers.get("Authorization")).toBe(
      "Bearer test-access-token",
    );
    expect(JSON.parse(options.body)).toEqual({
      dishId: "D0001",
      quantity: 2,
    });
  });

  it("updates a cart item's quantity", async () => {
    await setup();

    const fetchMock = mockFetch({ success: true });

    await client.callTool({
      name: "update_cart_item",
      arguments: { itemId: "item-123", quantity: 3 },
    });

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/cart/items/item-123");
    expect(options.method).toBe("PATCH");
    expect(JSON.parse(options.body)).toEqual({ quantity: 3 });
  });

  it("removes a cart item", async () => {
    await setup();

    const fetchMock = mockFetch({ success: true });

    await client.callTool({
      name: "remove_cart_item",
      arguments: { itemId: "item-123" },
    });

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/cart/items/item-123");
    expect(options.method).toBe("DELETE");
  });

  it("clears the active cart", async () => {
    await setup();

    const fetchMock = mockFetch({ success: true });

    await client.callTool({
      name: "clear_cart",
      arguments: {},
    });

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/cart/items");
    expect(options.method).toBe("DELETE");
  });

  it("returns an MCP error when the API rejects a cart operation", async () => {
    await setup();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "CART_ITEM_NOT_FOUND" },
          }),
          { status: 404 },
        ),
      ),
    );

    const result = await client.callTool({
      name: "remove_cart_item",
      arguments: { itemId: "missing-item" },
    });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("CART_ITEM_NOT_FOUND"),
        }),
      ]),
    );
  });

  it("rejects invalid quantities through input validation", async () => {
    await setup();

    const fetchMock = mockFetch({ success: true });

    const result = await client.callTool({
      name: "add_to_cart",
      arguments: { dishId: "D0001", quantity: 0 },
    });

    expect(result.isError).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
