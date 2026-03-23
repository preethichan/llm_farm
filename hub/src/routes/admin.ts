/**
 * Admin API routes – accounts, API keys, workers, metrics, logs.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type {
  AdminCreateAccountRequest,
  AdminUpdateAccountRequest,
  AdminCreateApiKeyRequest,
} from "shared";
import { requireApiKey } from "../auth.js";
import { requireSysadmin } from "../auth.js";
import { config } from "../config.js";
import * as accountsStore from "../store/accounts.js";
import * as apiKeysStore from "../store/apiKeys.js";
import * as workersStore from "../store/workers.js";
import { getQueueDepth } from "../scheduler.js";
import { readErrorLogLines, readMetricsLogLines } from "../logger.js";

async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  const key = await requireApiKey(request, reply);
  if (!key) return false;
  return requireSysadmin(request, reply);
}

export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    // Only enforce sysadmin auth for /admin/* paths; worker/client routes have their own auth.
    const path = request.url?.split("?")[0] ?? "";
    if (!path.startsWith("/admin")) return;

    const ok = await requireAdmin(request, reply);
    if (!ok) return;
  });

  app.get("/admin/accounts", async (_request, reply) => {
    if (reply.sent) return;
    const list = await accountsStore.listAccounts(config.dataDir);
    void reply.send({ accounts: list });
  });

  app.post<{ Body: AdminCreateAccountRequest }>("/admin/accounts", async (request, reply) => {
    if (reply.sent) return;
    const body = request.body;
    const account = await accountsStore.createAccount(config.dataDir, {
      username: body.username,
      passwordHash: body.passwordHash,
      role: body.role,
    });
    void reply.send({ account });
  });

  app.patch<{ Params: { id: string }; Body: AdminUpdateAccountRequest }>(
    "/admin/accounts/:id",
    async (request, reply) => {
      if (reply.sent) return;
      const account = await accountsStore.updateAccount(
        config.dataDir,
        request.params.id,
        request.body
      );
      if (!account) {
        void reply.status(404).send({ error: "Account not found" });
        return;
      }
      void reply.send({ account });
    }
  );

  app.get<{ Params: { accountId: string } }>("/admin/accounts/:accountId/keys", async (request, reply) => {
    if (reply.sent) return;
    const all = await apiKeysStore.listApiKeys(config.dataDir);
    const keys = all.filter((k) => k.accountId === request.params.accountId);
    void reply.send({ keys });
  });

  app.post<{ Params: { accountId: string }; Body: AdminCreateApiKeyRequest }>(
    "/admin/accounts/:accountId/keys",
    async (request, reply) => {
      if (reply.sent) return;
      const { record, rawKey } = await apiKeysStore.createApiKey(config.dataDir, {
        accountId: request.params.accountId,
        name: request.body.name,
      });
      void reply.send({ key: rawKey, keyId: record.id, name: record.name });
    }
  );

  app.delete<{ Params: { keyId: string } }>("/admin/keys/:keyId", async (request, reply) => {
    if (reply.sent) return;
    const ok = await apiKeysStore.revokeApiKey(config.dataDir, request.params.keyId);
    void reply.send({ ok, keyId: request.params.keyId });
  });

  app.get("/admin/workers", async (_request, reply) => {
    if (reply.sent) return;
    const workers = await workersStore.listWorkers(config.dataDir);
    void reply.send({ workers });
  });

  app.get("/admin/metrics", async (_request, reply) => {
    if (reply.sent) return;
    const queueDepth = getQueueDepth();
    void reply.send({
      requestsPerMinute: 0,
      workerUtilization: {},
      queueDepth,
      modelUsage: {},
    });
  });

  app.get<{ Querystring: { limit?: string } }>("/admin/logs/errors", async (request, reply) => {
    if (reply.sent) return;
    const limit = Math.min(parseInt(request.query.limit ?? "100", 10), 500);
    const lines = readErrorLogLines(limit);
    const entries = lines.map((line) => {
      try {
        return JSON.parse(line) as { ts: string; message: string; code?: string };
      } catch {
        return { ts: new Date().toISOString(), message: line };
      }
    });
    void reply.send({ entries });
  });

  app.get<{ Querystring: { limit?: string } }>("/admin/logs/metrics", async (request, reply) => {
    if (reply.sent) return;
    const limit = Math.min(parseInt(request.query.limit ?? "100", 10), 500);
    const lines = readMetricsLogLines(limit);
    void reply.send({ lines });
  });
}
