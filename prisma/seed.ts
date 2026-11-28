import { prisma } from "../src/lib/prisma";
import { resetAndSeedDatabase } from "../src/lib/ledgerService";

async function main() {
  console.log("Seeding BoliKhata database...");
  await resetAndSeedDatabase();
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
