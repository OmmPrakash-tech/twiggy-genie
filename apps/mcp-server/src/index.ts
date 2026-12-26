import "dotenv/config";

import { env } from "./config/env.js";
import { createApp } from "./app.js";

const app = createApp();

app.listen(env.PORT, "127.0.0.1", () => {
  console.log(`Twiggy Genie MCP server running on port ${env.PORT}`);
});
