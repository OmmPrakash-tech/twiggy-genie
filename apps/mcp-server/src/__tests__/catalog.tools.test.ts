import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerCatalogTools } from "../tools/catalog.tools.js";

describe("Catalog MCP tools", () => {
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
      name: "catalog-test",
      version: "1.0.0",
    });

    registerCatalogTools(server, "test-access-token");

    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    client = new Client({
      name: "catalog-test-client",
      version: "1.0.0",
    });

    await server.connect(serverTransport);
    await client.connect(clientTransport);
  }

  function mockFetch(payload: unknown) {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("registers all five catalog tools", async () => {
    await setup();

    const result = await client.listTools();
    const names = result.tools.map((tool) => tool.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "search_restaurants",
        "get_restaurant",
        "search_dishes",
        "get_menu",
        "get_cart",
      ]),
    );
  });

  it("searches restaurants with query parameters", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { restaurants: [] },
    });

    const result = await client.callTool({
      name: "search_restaurants",
      arguments: {
        city: "Bengaluru",
        isOpen: true,
        limit: 10,
      },
    });

    expect(result.isError).not.toBe(true);

    const [url, options] = fetchMock.mock.calls[0];

    expect(String(url)).toContain("/api/restaurants?");
    expect(String(url)).toContain("city=Bengaluru");
    expect(String(url)).toContain("isOpen=true");
    expect(String(url)).toContain("limit=10");
    expect(options.headers.get("Authorization")).toBe(
      "Bearer test-access-token",
    );
  });

  it("gets a restaurant using its encoded ID", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { restaurant: { id: "R001" } },
    });

    await client.callTool({
      name: "get_restaurant",
      arguments: { restaurantId: "R001" },
    });

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/restaurants/R001",
    );
  });

  it("searches dishes and joins allergen filters", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { dishes: [] },
    });

    await client.callTool({
      name: "search_dishes",
      arguments: {
        city: "Bengaluru",
        excludeAllergens: ["peanut", "milk"],
        jainFriendly: true,
      },
    });

    const url = String(fetchMock.mock.calls[0][0]);

    expect(url).toContain("/api/dishes?");
    expect(url).toContain("excludeAllergens=peanut%2Cmilk");
    expect(url).toContain("jainFriendly=true");
  });

  it("gets a restaurant menu with pagination", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { dishes: [] },
    });

    await client.callTool({
      name: "get_menu",
      arguments: {
        restaurantId: "R001",
        page: 2,
        limit: 20,
      },
    });

    const url = String(fetchMock.mock.calls[0][0]);

    expect(url).toContain("/api/restaurants/R001/menu?");
    expect(url).toContain("page=2");
    expect(url).toContain("limit=20");
  });

  it("gets the authenticated user's cart", async () => {
    await setup();

    const fetchMock = mockFetch({
      success: true,
      data: { cart: { items: [] } },
    });

    const result = await client.callTool({
      name: "get_cart",
      arguments: {},
    });

    expect(result.isError).not.toBe(true);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/cart");
  });

  it("returns MCP errors when the Commerce API request fails", async () => {
    await setup();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: "UNAUTHORIZED" },
          }),
          { status: 401 },
        ),
      ),
    );

    const result = await client.callTool({
      name: "get_cart",
      arguments: {},
    });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("UNAUTHORIZED"),
        }),
      ]),
    );
  });
});
