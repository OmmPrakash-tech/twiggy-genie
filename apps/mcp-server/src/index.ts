import "dotenv/config";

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

const app = createMcpExpressApp({
  host: "127.0.0.1",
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
  const accessToken = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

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

app.listen(env.PORT, "127.0.0.1", () => {
  console.log(`Twiggy Genie MCP server running on port ${env.PORT}`);
});
