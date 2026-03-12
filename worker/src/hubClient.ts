/**
 * Hub API client: register, long-poll, submit response.
 */
import type { WorkerRegistrationPayload, InferenceJob, WorkerResponsePayload } from "shared";
import type { WorkerConfig } from "./config.js";

export async function register(config: WorkerConfig): Promise<boolean> {
  const url = `${config.hubUrl}/worker/register`;
  const body: WorkerRegistrationPayload = {
    worker_id: config.workerId,
    hostname: config.hostname,
    supported_models: config.supportedModels,
    max_concurrent_jobs: config.maxConcurrentJobs,
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.hubApiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Hub register failed ${res.status}: ${text}`);
  }
  return true;
}

export async function poll(config: WorkerConfig): Promise<InferenceJob | null> {
  const params = new URLSearchParams({
    worker_id: config.workerId,
    supported_models: config.supportedModels.join(","),
  });
  const url = `${config.hubUrl}/worker/poll?${params}`;
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${config.hubApiKey}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Hub poll failed ${res.status}: ${text}`);
  }
  const data = (await res.json()) as { job: InferenceJob | null };
  return data.job;
}

export async function submitResponse(
  config: WorkerConfig,
  payload: WorkerResponsePayload
): Promise<void> {
  const url = `${config.hubUrl}/worker/response`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.hubApiKey}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Hub response submit failed ${res.status}: ${text}`);
  }
}
