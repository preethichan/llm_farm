/**
 * Auth: validate Bearer API key and attach apiKey + account to request.
 */
import type { FastifyRequest, FastifyReply } from "fastify";
import type { ApiKeyRecord, Account, Role } from "shared";
import { validateApiKey } from "./store/apiKeys.js";
import { getAccountById } from "./store/accounts.js";
import { config } from "./config.js";
import { logMetric } from "./logger.js";

export interface AuthPayload {
  apiKey: ApiKeyRecord;
  account: Account;
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthPayload;
  }
}

export async function requireApiKey(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<ApiKeyRecord | null> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    await reply.status(401).send({
      error: { message: "Missing or invalid Authorization header", type: "unauthorized" },
    });
    return null;
  }
  const secret = authHeader.slice(7).trim();
  const dataDir = config.dataDir;
  const apiKey = await validateApiKey(dataDir, secret);
  if (!apiKey) {
    logMetric("auth_failure", { reason: "invalid_key" });
    await reply.status(401).send({
      error: { message: "Invalid API key", type: "unauthorized" },
    });
    return null;
  }
  const account = await getAccountById(dataDir, apiKey.accountId);
  if (!account || account.disabled) {
    logMetric("auth_failure", { reason: "account_disabled", accountId: account?.id });
    await reply.status(401).send({
      error: { message: "Account disabled", type: "unauthorized" },
    });
    return null;
  }
  request.auth = { apiKey, account };
  return apiKey;
}

export function requireRole(role: Role) {
  return async function (request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
    const auth = request.auth;
    if (!auth) {
      await reply.status(401).send({
        error: { message: "Authentication required", type: "unauthorized" },
      });
      return false;
    }
    if (auth.account.role !== role) {
      await reply.status(403).send({
        error: {
          message: "Forbidden",
          type: "forbidden",
          requiredRole: role,
          actualRole: auth.account.role,
        },
      });
      return false;
    }
    return true;
  };
}

export function requireClient(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  return requireRole("client")(request, reply);
}

export function requireSysadmin(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  return requireRole("sysadmin")(request, reply);
}
