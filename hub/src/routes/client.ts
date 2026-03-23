/**
 * Client API routes – OpenAI-compatible chat/completions/embeddings.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type {
  ClientChatCompletionRequest,
  ClientChatCompletionResponse,
  ClientCompletionRequest,
  ClientCompletionResponse,
  ClientEmbeddingRequest,
  ClientEmbeddingResponse,
  ClientApiError,
} from "shared";
import { enqueueJob } from "../scheduler.js";
import { config } from "../config.js";
import { requireApiKey } from "../auth.js";
import { requireClient } from "../auth.js";
import { touchApiKeyLastUsed } from "../store/apiKeys.js";
import { logMetric } from "../logger.js";

function clientError(reply: FastifyReply, status: number, message: string, type: string): void {
  const err: ClientApiError = { error: { message, type } };
  void reply.status(status).send(err);
}

export async function registerClientRoutes(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", async (request: FastifyRequest, reply: FastifyReply) => {
    // Only run client auth for /v1/* routes; /admin and /worker have their own auth
    const path = request.url?.split("?")[0] ?? "";
    if (!path.startsWith("/v1")) return;

    const key = await requireApiKey(request, reply);
    if (!key) return;
    const ok = await requireClient(request, reply);
    if (!ok) return;
    const dataDir = config.dataDir;
    if (request.routerPath?.startsWith("/v1")) {
      await touchApiKeyLastUsed(dataDir, key.id);
    }
  });

  app.post<{ Body: ClientChatCompletionRequest }>(
    "/v1/chat/completions",
    async (request, reply) => {
      if (reply.sent) return;
      const auth = request.auth!;
      const body = request.body;
      const model = body.model ?? "unknown";
      const params = {
        temperature: body.temperature,
        max_tokens: body.max_tokens,
        top_p: body.top_p,
        stop: body.stop,
      };
      const { requestId, waitForResponse } = enqueueJob({
        apiKeyId: auth.apiKey.id,
        model,
        params,
        messages: body.messages,
        request_id: body.request_id,
      });
      try {
        const result = (await waitForResponse()) as { output?: string; error?: string; metrics?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } };
        if (result.error) {
          logMetric("request_failed", { requestId, error: result.error });
          clientError(reply, 502, result.error, "worker_error");
          return;
        }
        const content = typeof result.output === "string" ? result.output : "";
        const usage = result.metrics;
        const response: ClientChatCompletionResponse = {
          id: requestId,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model,
          choices: [
            { index: 0, message: { role: "assistant", content }, finish_reason: "stop" },
          ],
          usage: usage
            ? {
                prompt_tokens: usage.prompt_tokens ?? 0,
                completion_tokens: usage.completion_tokens ?? 0,
                total_tokens: usage.total_tokens ?? 0,
              }
            : undefined,
        };
        void reply.send(response);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Request failed";
        logMetric("request_failed", { requestId, error: message });
        clientError(reply, 504, message, "timeout");
      }
    }
  );

  app.post<{ Body: ClientCompletionRequest }>(
    "/v1/completions",
    async (request, reply) => {
      if (reply.sent) return;
      const auth = request.auth!;
      const body = request.body;
      const model = body.model ?? "unknown";
      const prompt = Array.isArray(body.prompt) ? body.prompt[0] : body.prompt;
      const params = {
        temperature: body.temperature,
        max_tokens: body.max_tokens,
        top_p: body.top_p,
        stop: body.stop,
      };
      const { requestId, waitForResponse } = enqueueJob({
        apiKeyId: auth.apiKey.id,
        model,
        params,
        prompt,
        request_id: body.request_id,
      });
      try {
        const result = (await waitForResponse()) as { output?: string; error?: string; metrics?: Record<string, number> };
        if (result.error) {
          logMetric("request_failed", { requestId, error: result.error });
          clientError(reply, 502, result.error, "worker_error");
          return;
        }
        const text = typeof result.output === "string" ? result.output : "";
        const usage = result.metrics;
        const response: ClientCompletionResponse = {
          id: requestId,
          object: "text_completion",
          created: Math.floor(Date.now() / 1000),
          model,
          choices: [{ index: 0, text, finish_reason: "stop" }],
          usage: usage
            ? {
                prompt_tokens: usage.prompt_tokens ?? 0,
                completion_tokens: usage.completion_tokens ?? 0,
                total_tokens: usage.total_tokens ?? 0,
              }
            : undefined,
        };
        void reply.send(response);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Request failed";
        logMetric("request_failed", { requestId, error: message });
        clientError(reply, 504, message, "timeout");
      }
    }
  );

  app.post<{ Body: ClientEmbeddingRequest }>(
    "/v1/embeddings",
    async (request, reply) => {
      if (reply.sent) return;
      const auth = request.auth!;
      const body = request.body;
      const model = body.model ?? "unknown";
      const input = body.input;
      const { requestId, waitForResponse } = enqueueJob({
        apiKeyId: auth.apiKey.id,
        model,
        params: {},
        input,
        request_id: body.request_id,
      });
      try {
        const result = (await waitForResponse()) as { output?: unknown; error?: string; metrics?: Record<string, number> };
        if (result.error) {
          logMetric("request_failed", { requestId, error: result.error });
          clientError(reply, 502, result.error, "worker_error");
          return;
        }
        const data = Array.isArray(result.output) ? result.output : [];
        const embeddings = Array.isArray(data)
          ? (data as number[][]).map((embedding, index) => ({
              object: "embedding" as const,
              index,
              embedding,
            }))
          : [];
        const response: ClientEmbeddingResponse = {
          object: "list",
          data: embeddings,
          model,
          usage: result.metrics
            ? { prompt_tokens: result.metrics.prompt_tokens ?? 0, total_tokens: result.metrics.total_tokens ?? 0 }
            : undefined,
        };
        void reply.send(response);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Request failed";
        logMetric("request_failed", { requestId, error: message });
        clientError(reply, 504, message, "timeout");
      }
    }
  );
}
