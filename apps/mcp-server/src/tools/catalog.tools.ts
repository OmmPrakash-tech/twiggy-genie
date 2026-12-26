import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { commerceApiRequest, CommerceApiError } from "../lib/commerce-api.js";

function registerReadTool(
  server: McpServer,
  name: string,
  description: string,
  inputSchema: Record<string, z.ZodType>,
  handler: (args: any, token: string) => Promise<unknown>,
  token: string,
) {
  server.tool(
    name,
    description,
    inputSchema,
    async (args) => {
      try {
        const result = await handler(args, token);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        const message =
          error instanceof CommerceApiError
            ? JSON.stringify(error.response)
            : error instanceof Error
              ? error.message
              : "Unexpected Commerce API error";

        return {
          content: [{ type: "text", text: message }],
          isError: true,
        };
      }
    },
  );
}

export function registerCatalogTools(
  server: McpServer,
  accessToken: string,
) {
  registerReadTool(
    server,
    "search_restaurants",
    "Search restaurants using city, cuisine, rating, availability, price band, and text filters.",
    {
      city: z.string().min(2).max(100).optional(),
      cuisine: z.string().min(2).max(100).optional(),
      search: z.string().min(1).max(100).optional(),
      isOpen: z.boolean().optional(),
      minRating: z.number().min(0).max(5).optional(),
      priceBand: z.number().int().min(1).max(4).optional(),
      sortBy: z.enum(["rating", "name"]).optional(),
      page: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    async (args) => {
      const query = new URLSearchParams();

      for (const [key, value] of Object.entries(args)) {
        if (value !== undefined) {
          query.set(
            key,
            key === "isOpen" ? String(value) : String(value),
          );
        }
      }

      return commerceApiRequest(
        `/api/restaurants?${query.toString()}`,
        accessToken,
      );
    },
    accessToken,
  );

  registerReadTool(
    server,
    "get_restaurant",
    "Get details of a restaurant using its restaurant ID.",
    {
      restaurantId: z.string().trim().min(1).max(50),
    },
    async ({ restaurantId }) =>
      commerceApiRequest(
        `/api/restaurants/${encodeURIComponent(restaurantId)}`,
        accessToken,
      ),
    accessToken,
  );

  registerReadTool(
    server,
    "search_dishes",
    "Search available dishes using category, dietary, allergen, price, spice, rating, restaurant, city, and cuisine filters. Always use category when the user requests a specific food type such as desserts, starters, snacks, or main courses. Do not substitute dishes from another category.",
    {
      search: z.string().min(1).max(100).optional(),
      restaurantId: z.string().min(1).max(50).optional(),
      city: z.string().min(2).max(100).optional(),
      cuisine: z.string().min(2).max(100).optional(),

      category: z.enum([
        "starter",
        "main_course",
        "dessert",
        "snack",
        "beverage",
        "other",
      ]).optional(),

      vegType: z.enum(["veg", "egg", "nonveg"]).optional(),
      jainFriendly: z.boolean().optional(),
      excludeAllergens: z.array(z.string().min(1)).max(30).optional(),
      minPrice: z.number().min(0).max(100000).optional(),
      maxPrice: z.number().min(0).max(100000).optional(),
      maxSpiceLevel: z.number().int().min(1).max(5).optional(),
      minRating: z.number().min(0).max(5).optional(),
      sortBy: z.enum(["price", "rating", "name"]).optional(),
      page: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    async (args) => {
      const query = new URLSearchParams();

      for (const [key, value] of Object.entries(args)) {
        if (value === undefined) continue;

        if (key === "excludeAllergens" && Array.isArray(value)) {
          query.set(key, value.join(","));
        } else {
          query.set(
            key,
            key === "jainFriendly" ? String(value) : String(value),
          );
        }
      }

      return commerceApiRequest(
        `/api/dishes?${query.toString()}`,
        accessToken,
      );
    },
    accessToken,
  );

  registerReadTool(
    server,
    "get_menu",
    "Get the available menu of a restaurant with pagination.",
    {
      restaurantId: z.string().trim().min(1).max(50),
      page: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    async ({ restaurantId, page, limit }) => {
      const query = new URLSearchParams();

      if (page !== undefined) query.set("page", String(page));
      if (limit !== undefined) query.set("limit", String(limit));

      return commerceApiRequest(
        `/api/restaurants/${encodeURIComponent(restaurantId)}/menu?${query.toString()}`,
        accessToken,
      );
    },
    accessToken,
  );

  registerReadTool(
    server,
    "get_cart",
    "Retrieve the authenticated user's active shopping cart.",
    {},
    async () => commerceApiRequest("/api/cart", accessToken),
    accessToken,
  );

  registerReadTool(
    server,
    "view_cart",
    "View the authenticated user's current shopping cart, including items, quantities and totals.",
    {},
    async () => commerceApiRequest("/api/cart", accessToken),
    accessToken,
  );
}
