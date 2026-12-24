import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { env } from "../../config/env.js";

export async function connectMcpClient(accessToken: string) {
  if (!accessToken.trim()) {
    throw new Error("User access token is required");
  }

  const transport = new StreamableHTTPClientTransport(
    new URL(env.MCP_SERVER_URL),
    {
      requestInit: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    },
  );

  const client = new Client({
    name: "twiggy-genie-agent",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);

    return {
      client,
      close: async () => {
        await transport.close();
      },
    };
  } catch (error) {
    await transport.close().catch(() => undefined);
    throw error;
  }
}
