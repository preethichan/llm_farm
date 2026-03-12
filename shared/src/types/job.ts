/**
 * Inference job: client request enqueued by hub and executed by a worker.
 */
export type JobStatus = "pending" | "assigned" | "running" | "completed" | "failed" | "timeout";

export interface InferenceJob {
  requestId: string;
  apiKeyId: string;
  model: string;
  /** OpenAI-style params: temperature, max_tokens, etc. */
  params: Record<string, unknown>;
  /** For chat completions. */
  messages?: ChatMessage[];
  /** For text completions / single prompt. */
  prompt?: string;
  /** For embeddings. */
  input?: string | string[];
  status: JobStatus;
  assignedWorkerId?: string;
  createdAt: string;
  updatedAt: string;
  /** When hub assigned to worker (for timeout tracking). */
  assignedAt?: string;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface JobMetrics {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs?: number;
  model?: string;
}
