/**
 * Worker registration and runtime state (stored and updated by hub).
 */
export interface WorkerRecord {
  workerId: string;
  hostname: string;
  supportedModels: string[];
  gpuInfo?: string;
  maxConcurrentJobs: number;
  /** Current number of jobs in progress (updated by hub). */
  currentJobs: number;
  status: "online" | "busy" | "offline" | "unhealthy";
  lastSeenAt: string; // ISO 8601
  registeredAt: string;
}

export interface WorkerRegistrationPayload {
  worker_id: string;
  hostname: string;
  supported_models: string[];
  gpu_info?: string;
  max_concurrent_jobs: number;
}

export interface WorkerPollQuery {
  worker_id: string;
  supported_models: string[]; // optional re-declaration for matching
}
