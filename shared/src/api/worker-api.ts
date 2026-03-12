/**
 * Worker API – registration, poll, response.
 * Base path: /worker
 */

import type { InferenceJob } from "../types/job.js";
import type { WorkerRegistrationPayload } from "../types/worker.js";
import type { WorkerResponsePayload } from "../types/response.js";

export type { WorkerResponsePayload } from "../types/response.js";

// ----- Registration -----
// POST /worker/register
export type WorkerRegisterRequest = WorkerRegistrationPayload;
export interface WorkerRegisterResponse {
  ok: boolean;
  worker_id: string;
  message?: string;
}

// ----- Long poll for work -----
// GET /worker/poll?worker_id=...&supported_models=model1,model2
// Query: WorkerPollQuery (worker_id, supported_models)
export interface WorkerPollResponse {
  job: InferenceJob | null;
  wait_seconds?: number; // hint for next poll if no job
}

// ----- Submit result -----
// POST /worker/response
export type WorkerSubmitResponseRequest = WorkerResponsePayload;
export interface WorkerSubmitResponseResult {
  ok: boolean;
  request_id: string;
  message?: string;
}

// ----- Health / heartbeat (optional) -----
// POST /worker/heartbeat
export interface WorkerHeartbeatRequest {
  worker_id: string;
  current_jobs?: number;
  status?: "online" | "busy";
}
export interface WorkerHeartbeatResponse {
  ok: boolean;
}
