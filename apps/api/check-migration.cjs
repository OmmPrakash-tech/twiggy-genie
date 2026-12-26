require("dotenv").config();

const { PrismaClient } = require("./generated/prisma");

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.$queryRaw`
    SELECT migration_name, finished_at, rolled_back_at
    FROM "_prisma_migrations"
    WHERE migration_name =
      '20261226101234_add_encrypted_order_confirmation_token'
  `;

  console.table(result);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());