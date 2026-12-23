import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  commerceApiRequest,
  CommerceApiError,
} from "../lib/commerce-api.js";

function registerCartTool(
  server: McpServer,
  name: string,
  description: string,
  inputSchema: Record<string, z.ZodType>,
  handler: (args: any) => Promise<unknown>,
) {
  server.tool(
    name,
    description,
    inputSchema,
    async (args) => {
      try {
        const result = await handler(args);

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

export function registerCartTools(
  server: McpServer,
  accessToken: string,
) {
  registerCartTool(
    server,
    "add_to_cart",
    "Add a dish to the authenticated user's cart. Only one restaurant can be present in a cart.",
    {
      dishId: z.string().trim().min(1).max(50),
      quantity: z.number().int().min(1).max(99).default(1),
    },
    async ({ dishId, quantity }) =>
      commerceApiRequest(
        "/api/cart/items",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({ dishId, quantity }),
        },
      ),
  );

  registerCartTool(
    server,
    "update_cart_item",
    "Update the quantity of an item in the authenticated user's active cart.",
    {
      itemId: z.string().trim().min(1).max(50),
      quantity: z.number().int().min(1).max(99),
    },
    async ({ itemId, quantity }) =>
      commerceApiRequest(
        `/api/cart/items/${encodeURIComponent(itemId)}`,
        accessToken,
        {
          method: "PATCH",
          body: JSON.stringify({ quantity }),
        },
      ),
  );

  registerCartTool(
    server,
    "remove_cart_item",
    "Remove an item from the authenticated user's active cart.",
    {
      itemId: z.string().trim().min(1).max(50),
    },
    async ({ itemId }) =>
      commerceApiRequest(
        `/api/cart/items/${encodeURIComponent(itemId)}`,
        accessToken,
        {
          method: "DELETE",
        },
      ),
  );

  registerCartTool(
    server,
    "clear_cart",
    "Remove all items from the authenticated user's active cart.",
    {},
    async () =>
      commerceApiRequest(
        "/api/cart/items",
        accessToken,
        {
          method: "DELETE",
        },
      ),
  );
}
