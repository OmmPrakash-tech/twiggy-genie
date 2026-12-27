import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),

  WEB_ORIGIN: z.string().url().default("http://localhost:3000"),

  LLM_PROVIDER: z.enum(["ollama", "gemini"]).default("gemini"),

  OLLAMA_BASE_URL: z.string().url().default("http://localhost:11434"),

  OLLAMA_MODEL: z.string().min(1).default("qwen3:8b"),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

  JWT_ISSUER: z.string().min(1),

  JWT_AUDIENCE: z.string().min(1),

  JWT_EXPIRES_IN: z.coerce.number().int().positive().default(3600),

  DATABASE_URL: z.string().url(),

  ORDER_CONFIRMATION_ENCRYPTION_KEY: z
    .string()
    .regex(/^[a-fA-F0-9]{64}$/, "Must be a 32-byte hexadecimal key"),

  GEMINI_API_KEY: z.string().optional(),

  GEMINI_MODEL: z.string().min(1).default("gemini-4-hydrogen"),

  MCP_SERVER_URL: z.string().url(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");

  for (const issue of parsedEnv.error.issues) {
    console.error(`- ${issue.path.join(".")}: ${issue.message}`);
  }

  process.exit(1);
}

if (
  parsedEnv.data.LLM_PROVIDER === "gemini" &&
  !parsedEnv.data.GEMINI_API_KEY?.trim()
) {
  console.error("GEMINI_API_KEY is required when LLM_PROVIDER=gemini");
  process.exit(1);
}

export const env = parsedEnv.data;