/**
 * Metrics events written to metrics.log (one JSON line per event).
 */
export type MetricsEventType =
  | "request_received"
  | "request_completed"
  | "request_failed"
  | "request_timeout"
  | "worker_registered"
  | "worker_poll"
  | "worker_response"
  | "worker_failed"
  | "auth_failure";

export interface MetricsEvent {
  type: MetricsEventType;
  ts: string; // ISO 8601
  [key: string]: unknown;
}

/** Aggregatable metrics (for admin dashboard). */
export interface MetricsSummary {
  requestsPerMinute: number;
  workerUtilization: Record<string, number>;
  queueDepth: number;
  latencyP50Ms?: number;
  latencyP99Ms?: number;
  modelUsage: Record<string, number>;
}
