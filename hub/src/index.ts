/**
 * Hub server entry point.
 */
import { config, ensureConfig } from "./config.js";
import { buildApp, startServer } from "./server.js";
import * as accountsStore from "./store/accounts.js";
import * as apiKeysStore from "./store/apiKeys.js";

async function bootstrap(): Promise<void> {
  const accounts = await accountsStore.listAccounts(config.dataDir);
  if (accounts.length > 0) return;
  const adminUser = process.env.ADMIN_USERNAME;
  const adminHash = process.env.ADMIN_PASSWORD_HASH;
  if (!adminUser || !adminHash) {
    console.warn("No accounts found. Set ADMIN_USERNAME and ADMIN_PASSWORD_HASH to create the first sysadmin.");
    return;
  }
  const account = await accountsStore.createAccount(config.dataDir, {
    username: adminUser,
    passwordHash: adminHash,
    role: "sysadmin",
  });
  const { rawKey } = await apiKeysStore.createApiKey(config.dataDir, {
    accountId: account.id,
    name: "Bootstrap admin key",
  });
  console.log("Bootstrap: created sysadmin account and API key. Save this key (shown once):");
  console.log(rawKey);
}

async function main(): Promise<void> {
  ensureConfig();
  await bootstrap();
  const app = await buildApp();
  await startServer(app);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
