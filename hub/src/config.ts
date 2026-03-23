/**
 * Hub configuration from environment.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const env = process.env;

/** Hub package root (parent of dist/ or src/). */
const hubRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDataDir = path.join(hubRoot, "data");
const defaultLogsDir = path.join(hubRoot, "logs");

export const config = {
  nodeEnv: env.NODE_ENV ?? "development",
  port: parseInt(env.PORT ?? "3443", 10),
  /** Use HTTPS. If false (e.g. dev), server runs HTTP. */
  useHttps: env.USE_HTTPS !== "0",
  /** Path to TLS key file (PEM). Required when useHttps is true. */
  tlsKeyPath: env.TLS_KEY_PATH ?? "",
  /** Path to TLS cert file (PEM). Required when useHttps is true. */
  tlsCertPath: env.TLS_CERT_PATH ?? "",
  /** Root key for encrypting sensitive data (e.g. API key hashes). */
  rootKey: env.ROOT_KEY ?? "",
  /** Directory for persistent JSON files (accounts, keys, workers). */
  dataDir: env.DATA_DIR ?? defaultDataDir,
  /** Directory for log files (metrics.log, errors.log). */
  logsDir: env.LOGS_DIR ?? defaultLogsDir,
  /** Client request timeout (ms) waiting for worker response. */
  clientRequestTimeoutMs: parseInt(env.CLIENT_REQUEST_TIMEOUT_MS ?? "120000", 10),
  /** Worker long-poll timeout (seconds). */
  workerPollTimeoutSeconds: parseInt(env.WORKER_POLL_TIMEOUT_SECONDS ?? "30", 10),
} as const;

export function ensureConfig(): void {
  if (config.useHttps && (!config.tlsKeyPath || !config.tlsCertPath)) {
    throw new Error("TLS_KEY_PATH and TLS_CERT_PATH are required when USE_HTTPS is not 0");
  }
  if (!config.rootKey && config.nodeEnv === "production") {
    throw new Error("ROOT_KEY is required in production");
  }
}
