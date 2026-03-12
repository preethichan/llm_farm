import type { JobMetrics } from "./job.js";

/**
 * Worker submits this to hub after completing (or failing) a job.
 */
export interface WorkerResponsePayload {
  request_id: string;
  worker_id: string;
  output?: string | unknown; // text or structured (e.g. embeddings array)
  error?: string;
  metrics?: JobMetrics;
}
