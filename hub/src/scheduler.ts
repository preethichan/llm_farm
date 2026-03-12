/**
 * Request queue and scheduler: match jobs to workers, track waiting clients.
 */
import type { InferenceJob } from "shared";
import { config } from "./config.js";
import { logMetric } from "./logger.js";

const pendingJobs: InferenceJob[] = [];
const inFlight = new Map<string, { job: InferenceJob; workerId: string }>();
const waitingClients = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (err: Error) => void; timeoutHandle: ReturnType<typeof setTimeout> }
>();
const waitingWorkers: Array<{
  workerId: string;
  models: string[];
  resolve: (job: InferenceJob) => void;
  timeoutHandle: ReturnType<typeof setTimeout>;
}> = [];

function now(): string {
  return new Date().toISOString();
}

function generateRequestId(): string {
  return "req_" + Date.now() + "_" + Math.random().toString(36).slice(2, 11);
}

export interface EnqueueJobInput {
  apiKeyId: string;
  model: string;
  params: Record<string, unknown>;
  messages?: InferenceJob["messages"];
  prompt?: string;
  input?: string | string[];
  request_id?: string;
}

export function enqueueJob(jobInput: EnqueueJobInput): {
  requestId: string;
  waitForResponse: () => Promise<unknown>;
} {
  const requestId = jobInput.request_id ?? generateRequestId();
  const fullJob: InferenceJob = {
    requestId,
    apiKeyId: jobInput.apiKeyId,
    model: jobInput.model,
    params: jobInput.params,
    messages: jobInput.messages,
    prompt: jobInput.prompt,
    input: jobInput.input,
    status: "pending",
    createdAt: now(),
    updatedAt: now(),
  };
  pendingJobs.push(fullJob);
  logMetric("request_received", { requestId, model: fullJob.model });

  const waitForResponse = (): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const timeoutHandle = setTimeout(() => {
        if (waitingClients.has(requestId)) {
          waitingClients.delete(requestId);
          inFlight.delete(requestId);
          logMetric("request_timeout", { requestId });
          reject(new Error("Request timeout"));
        }
      }, config.clientRequestTimeoutMs);
      waitingClients.set(requestId, { resolve, reject, timeoutHandle });
      tryAssignJobToWaitingWorker(fullJob);
    });

  return { requestId, waitForResponse };
}

function tryAssignJobToWaitingWorker(job: InferenceJob): boolean {
  const idx = waitingWorkers.findIndex((w) => w.models.includes(job.model));
  if (idx === -1) return false;
  const w = waitingWorkers[idx];
  waitingWorkers.splice(idx, 1);
  clearTimeout(w.timeoutHandle);
  const idxPending = pendingJobs.findIndex((j) => j.requestId === job.requestId);
  if (idxPending !== -1) pendingJobs.splice(idxPending, 1);
  job.status = "assigned";
  job.assignedWorkerId = w.workerId;
  job.assignedAt = now();
  job.updatedAt = now();
  inFlight.set(job.requestId, { job, workerId: w.workerId });
  w.resolve(job);
  logMetric("worker_poll", { workerId: w.workerId, requestId: job.requestId });
  return true;
}

export function pollForJob(workerId: string, models: string[]): Promise<InferenceJob | null> {
  const matching = pendingJobs.findIndex((j) => models.includes(j.model));
  if (matching !== -1) {
    const job = pendingJobs.splice(matching, 1)[0];
    job.status = "assigned";
    job.assignedWorkerId = workerId;
    job.assignedAt = now();
    job.updatedAt = now();
    inFlight.set(job.requestId, { job, workerId });
    logMetric("worker_poll", { workerId, requestId: job.requestId });
    return Promise.resolve(job);
  }
  return new Promise<InferenceJob | null>((resolve) => {
    const timeoutHandle = setTimeout(() => {
      const i = waitingWorkers.findIndex((x) => x.workerId === workerId && x.resolve === resolve);
      if (i !== -1) waitingWorkers.splice(i, 1);
      resolve(null);
    }, config.workerPollTimeoutSeconds * 1000);
    waitingWorkers.push({ workerId, models, resolve, timeoutHandle });
  });
}

export function submitResponse(
  requestId: string,
  workerId: string,
  output: unknown,
  error?: string,
  metrics?: Record<string, unknown>
): boolean {
  const client = waitingClients.get(requestId);
  const inF = inFlight.get(requestId);
  if (inF) inFlight.delete(requestId);
  if (client) {
    clearTimeout(client.timeoutHandle);
    waitingClients.delete(requestId);
    client.resolve({ output, error, metrics });
    logMetric("worker_response", { requestId, workerId });
    return true;
  }
  logMetric("request_failed", { requestId, reason: "no_waiting_client" });
  return false;
}

export function getQueueDepth(): number {
  return pendingJobs.length;
}

export function getInFlightCount(): number {
  return inFlight.size;
}
