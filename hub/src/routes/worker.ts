/**
 * Worker API routes – register, long-poll, submit response.
 */
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import type { WorkerRegisterRequest, WorkerPollResponse, WorkerSubmitResponseRequest } from "shared";
import { requireApiKey } from "../auth.js";
import { config } from "../config.js";
import { upsertWorker, updateWorkerStatus, getWorkerById } from "../store/workers.js";
import { pollForJob, submitResponse } from "../scheduler.js";
import { logMetric } from "../logger.js";

async function requireWorkerAuth(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  const key = await requireApiKey(request, reply);
  if (!key) return false;
  if (request.auth!.account.role !== "worker") {
    void reply.status(403).send({ error: { message: "Worker role required", type: "forbidden" } });
    return false;
  }
  return true;
}

export async function registerWorkerRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Body: WorkerRegisterRequest }>("/worker/register", async (request, reply) => {
    const ok = await requireWorkerAuth(request, reply);
    if (!ok) return;
    const body = request.body;
    const workerId = body.worker_id;
    const dataDir = config.dataDir;
    await upsertWorker(dataDir, body);
    logMetric("worker_registered", { workerId });
    void reply.send({ ok: true, worker_id: workerId });
  });

  app.get<{ Querystring: { worker_id: string; supported_models?: string } }>(
    "/worker/poll",
    async (request, reply) => {
      const ok = await requireWorkerAuth(request, reply);
      if (!ok) return;
      const workerId = request.query.worker_id;
      const modelsStr = request.query.supported_models ?? "";
      const models = modelsStr ? modelsStr.split(",").map((s) => s.trim()).filter(Boolean) : [];
      const job = await pollForJob(workerId, models);
      if (job) {
        const w = await getWorkerById(config.dataDir, workerId);
        await updateWorkerStatus(config.dataDir, workerId, {
          currentJobs: (w?.currentJobs ?? 0) + 1,
          lastSeenAt: new Date().toISOString(),
        });
      }
      const response: WorkerPollResponse = {
        job,
        wait_seconds: job ? undefined : config.workerPollTimeoutSeconds,
      };
      void reply.send(response);
    }
  );

  app.post<{ Body: WorkerSubmitResponseRequest }>("/worker/response", async (request, reply) => {
    const ok = await requireWorkerAuth(request, reply);
    if (!ok) return;
    const body = request.body;
    const { request_id, worker_id, output, error, metrics } = body;
    const accepted = submitResponse(
      request_id,
      worker_id,
      output ?? null,
      error,
      metrics as Record<string, unknown> | undefined
    );
    const dataDir = config.dataDir;
    const worker = await getWorkerById(dataDir, worker_id);
    if (worker) {
      await updateWorkerStatus(dataDir, worker_id, {
        currentJobs: Math.max(0, worker.currentJobs - 1),
        lastSeenAt: new Date().toISOString(),
      });
    }
    if (!accepted) {
      logMetric("worker_failed", { request_id, worker_id, reason: "no_waiting_client" });
    }
    void reply.send({ ok: accepted, request_id });
  });
}
