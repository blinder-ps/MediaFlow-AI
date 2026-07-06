import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME ?? "Admin";
  const adminRole = process.env.ADMIN_ROLE === "editor" ? "editor" : "admin";

  if (!adminEmail || !adminPassword) {
    // eslint-disable-next-line no-console
    console.log("[seed] Skipping admin bootstrap: ADMIN_EMAIL/ADMIN_PASSWORD not set.");
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email: adminEmail.toLowerCase() } });
  if (existing) {
    // eslint-disable-next-line no-console
    console.log("[seed] Admin already exists:", adminEmail);
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.create({
    data: {
      email: adminEmail.toLowerCase(),
      passwordHash,
      name: adminName,
      role: adminRole,
    },
  });

  // Seed settings defaults.
  await prisma.settings.upsert({
    where: { key: "ai.enabled" },
    update: { value: true },
    create: { key: "ai.enabled", value: true },
  });

  // eslint-disable-next-line no-console
  console.log("[seed] Done.");
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

