import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDatabase } from "./db/index.js";
import { ensureAdminUser } from "./db/seed.js";

async function main() {
  const config = loadConfig();
  const dbHandle = createDatabase(config.databaseUrl);

  const seeded = await ensureAdminUser(dbHandle.db, config.adminEmail, config.adminPassword);
  const app = await buildApp({ config, db: dbHandle.db });

  if (seeded.created) {
    app.log.info({ email: seeded.email }, "Akun admin awal berhasil dibuat.");
  }

  const shutdown = async () => {
    app.log.info("Menutup server...");
    await app.close();
    dbHandle.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ host: config.host, port: config.port });
  app.log.info(`Server aktif di http://${config.host}:${config.port}`);
}

main().catch((err) => {
  console.error("Gagal menjalankan server:", err);
  process.exit(1);
});
