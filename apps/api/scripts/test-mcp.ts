import "dotenv/config";
import { connectMcpClient } from "../src/modules/agent/mcp.client.js";

async function main() {
  const token = process.env.MCP_TEST_TOKEN;

  if (!token) {
    throw new Error("MCP_TEST_TOKEN is missing");
  }

  const connection = await connectMcpClient(token);

  try {
    const result = await connection.client.listTools();

    console.log("MCP connection successful.");
    console.log(`Total tools discovered: ${result.tools.length}`);
    console.log("\nAvailable tools:");

    for (const tool of result.tools) {
      console.log(`- ${tool.name}`);
    }
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error("MCP test failed:", error);
  process.exitCode = 1;
});
