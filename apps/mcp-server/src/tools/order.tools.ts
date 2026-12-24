import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  commerceApiRequest,
  CommerceApiError,
} from "../lib/commerce-api.js";

function registerOrderTool(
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

export function registerOrderTools(
  server: McpServer,
  accessToken: string,
) {
  // 1. Preview order
  registerOrderTool(
    server,
    "preview_order",
    "Generate an order preview for the authenticated user's active cart. Returns delivery details, totals, confirmation ID and a short-lived confirmation token. This does not place an order.",
    {
      addressId: z.string().uuid().optional(),
    },
    async ({ addressId }) =>
      commerceApiRequest(
        "/api/orders/preview",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify(
            addressId ? { addressId } : {},
          ),
        },
      ),
  );

  // 2. Confirm order
  registerOrderTool(
    server,
    "confirm_order",
    "Place an order using a valid, unexpired order preview confirmation ID and token. Call this only after the user has explicitly reviewed and authorized the exact order.",
    {
      confirmationId: z.string().uuid(),
      confirmationToken: z.string().min(32).max(200),
    },
    async ({ confirmationId, confirmationToken }) =>
      commerceApiRequest(
        "/api/orders/confirm",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            confirmationId,
            confirmationToken,
          }),
        },
      ),
  );

  // 3. Order history
  registerOrderTool(
    server,
    "get_orders",
    "Retrieve the authenticated user's order history with pagination.",
    {
      page: z.number().int().min(1).default(1),
      limit: z.number().int().min(1).max(50).default(10),
    },
    async ({ page, limit }) => {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });

      return commerceApiRequest(
        `/api/orders?${query.toString()}`,
        accessToken,
      );
    },
  );

  // 4. Order details
  registerOrderTool(
    server,
    "get_order",
    "Retrieve details and status events for an individual order belonging to the authenticated user.",
    {
      orderId: z.string().uuid(),
    },
    async ({ orderId }) =>
      commerceApiRequest(
        `/api/orders/${encodeURIComponent(orderId)}`,
        accessToken,
      ),
  );

  // 5. Cancel order
  registerOrderTool(
    server,
    "cancel_order",
    "Cancel an order belonging to the authenticated user. Only orders with PLACED status can be cancelled.",
    {
      orderId: z.string().uuid(),
      reason: z.string().trim().min(3).max(500).optional(),
    },
    async ({ orderId, reason }) =>
      commerceApiRequest(
        `/api/orders/${encodeURIComponent(orderId)}/cancel`,
        accessToken,
        {
          method: "POST",
          body: JSON.stringify(
            reason ? { reason } : {},
          ),
        },
      ),
  );

  // Required compatibility tool: place_order
  registerOrderTool(
    server,
    "place_order",
    "Place an order only after the user explicitly approves the exact order preview. Requires a valid, unexpired confirmation ID and token returned by preview_order.",
    {
      confirmationId: z.string().uuid(),
      confirmationToken: z.string().min(32).max(200),
    },
    async ({ confirmationId, confirmationToken }) =>
      commerceApiRequest(
        "/api/orders/confirm",
        accessToken,
        {
          method: "POST",
          body: JSON.stringify({
            confirmationId,
            confirmationToken,
          }),
        },
      ),
  );

  // Required compatibility tool: track_order
  registerOrderTool(
    server,
    "track_order",
    "Track an order belonging to the authenticated user and retrieve its current status and status events.",
    {
      orderId: z.string().uuid(),
    },
    async ({ orderId }) =>
      commerceApiRequest(
        `/api/orders/${encodeURIComponent(orderId)}`,
        accessToken,
      ),
  );
}
