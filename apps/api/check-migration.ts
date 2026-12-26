import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client";

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.$queryRaw`
    SELECT
      COUNT(*) AS total,
      COUNT(*) FILTER (
        WHERE encrypted_token IS NULL
      ) AS null_tokens,
      COUNT(*) FILTER (
        WHERE encrypted_token = 'legacy-invalidated'
      ) AS legacy_rows
    FROM order_confirmations
  `;

  console.log(result);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());