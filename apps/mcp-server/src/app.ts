import cors from "cors";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Request, Response } from "express";

import { env } from "./config/env.js";
import { registerCatalogTools } from "./tools/catalog.tools.js";
import { registerCartTools } from "./tools/cart.tools.js";
import { registerOrderTools } from "./tools/order.tools.js";

const allowedOrigins = [
  "http://127.0.0.1:6274",
  "http://localhost:6274",
];

export function createApp() {
  const app = createMcpExpressApp({
  host: "0.0.0.0",
  allowedHosts: [...new Set([env.ALLOWED_HOST, "127.0.0.1"])],
});

  app.use(
    cors({
      origin: allowedOrigins,
      methods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Authorization",
        "Content-Type",
        "Accept",
        "MCP-Protocol-Version",
        "Last-Event-ID",
      ],
      exposedHeaders: [
        "Mcp-Session-Id",
        "Mcp-Protocol-Version",
        "WWW-Authenticate",
      ],
      maxAge: 86400,
    }),
  );

  app.all("/mcp", async (req: Request, res: Response) => {
    const authorization = req.headers.authorization ?? "";
    const bearerMatch = authorization.match(/^Bearer\s+(\S+)$/i);

    if (!bearerMatch) {
      res.setHeader("WWW-Authenticate", 'Bearer realm="twiggy-genie"');
      res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "A valid bearer token is required.",
        },
      });
      return;
    }

    const accessToken = bearerMatch[1];

    const server = new McpServer({
      name: "twiggy-genie",
      version: "1.0.0",
    });

    registerCatalogTools(server, accessToken);
    registerCartTools(server, accessToken);
    registerOrderTools(server, accessToken);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP request error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: "MCP request failed",
        });
      }
    } finally {
      await transport.close();
      await server.close();
    }
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({
      success: true,
      service: "twiggy-genie-mcp",
      status: "healthy",
    });
  });

  return app;
}
