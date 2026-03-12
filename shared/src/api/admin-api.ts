/**
 * Admin API – accounts, API keys, workers, metrics, logs.
 * Base path: /admin
 * Auth: sysadmin role (e.g. Bearer admin API key or session).
 */

import type { Account } from "../types/account.js";
import type { ApiKeyRecord } from "../types/api-key.js";
import type { WorkerRecord } from "../types/worker.js";
import type { MetricsSummary } from "../types/metrics.js";

// ----- Accounts -----
// GET /admin/accounts
export interface AdminListAccountsResponse {
  accounts: Account[];
}

// POST /admin/accounts
export interface AdminCreateAccountRequest {
  username: string;
  passwordHash: string;
  role: "client" | "worker" | "sysadmin";
}
export interface AdminCreateAccountResponse {
  account: Account;
}

// PATCH /admin/accounts/:id
export interface AdminUpdateAccountRequest {
  disabled?: boolean;
}
export interface AdminUpdateAccountResponse {
  account: Account;
}

// ----- API Keys -----
// GET /admin/accounts/:accountId/keys
export interface AdminListApiKeysResponse {
  keys: ApiKeyRecord[];
}

// POST /admin/accounts/:accountId/keys
export interface AdminCreateApiKeyRequest {
  name?: string;
}
export interface AdminCreateApiKeyResponse {
  /** Only returned once; server stores hash. */
  key: string;
  keyId: string;
  name?: string;
}

// DELETE /admin/keys/:keyId (revoke)
export interface AdminRevokeApiKeyResponse {
  ok: boolean;
  keyId: string;
}

// ----- Workers -----
// GET /admin/workers
export interface AdminListWorkersResponse {
  workers: WorkerRecord[];
}

// ----- Metrics -----
// GET /admin/metrics
export type AdminMetricsResponse = MetricsSummary;

// ----- Logs -----
// GET /admin/logs/errors?limit=100
export interface AdminErrorLogEntry {
  ts: string;
  message: string;
  code?: string;
  [key: string]: unknown;
}
export interface AdminErrorLogsResponse {
  entries: AdminErrorLogEntry[];
}

// GET /admin/logs/metrics?limit=100 (raw tail)
export interface AdminMetricsLogResponse {
  lines: string[]; // JSON lines
}
