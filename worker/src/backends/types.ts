/**
 * LLM backend interface: run chat, completion, or embeddings.
 */
import type { InferenceJob, JobMetrics } from "shared";

export interface RunResult {
  output: string | unknown;
  error?: string;
  metrics?: JobMetrics;
}

export interface LlmBackend {
  run(job: InferenceJob): Promise<RunResult>;
}
