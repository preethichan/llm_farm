import path from "node:path";
import type { WorkerRecord, WorkerRegistrationPayload } from "shared";
import { readJsonFile, writeJsonFile } from "./fileStore.js";

const FILENAME = "workers.json";

interface WorkersFile {
  workers: WorkerRecord[];
}

function workersPath(dataDir: string): string {
  return path.join(dataDir, FILENAME);
}

export async function listWorkers(dataDir: string): Promise<WorkerRecord[]> {
  const file = await readJsonFile<WorkersFile>(workersPath(dataDir));
  return file?.workers ?? [];
}

export async function getWorkerById(dataDir: string, workerId: string): Promise<WorkerRecord | null> {
  const workers = await listWorkers(dataDir);
  return workers.find((w) => w.workerId === workerId) ?? null;
}

export async function upsertWorker(dataDir: string, payload: WorkerRegistrationPayload): Promise<WorkerRecord> {
  const filePath = workersPath(dataDir);
  let file = await readJsonFile<WorkersFile>(filePath);
  if (!file) file = { workers: [] };
  const now = new Date().toISOString();
  const existing = file.workers.find((w) => w.workerId === payload.worker_id);
  const record: WorkerRecord = {
    workerId: payload.worker_id,
    hostname: payload.hostname,
    supportedModels: payload.supported_models,
    gpuInfo: payload.gpu_info,
    maxConcurrentJobs: payload.max_concurrent_jobs,
    currentJobs: existing?.currentJobs ?? 0,
    status: "online",
    lastSeenAt: now,
    registeredAt: existing?.registeredAt ?? now,
  };
  if (existing) {
    const idx = file.workers.indexOf(existing);
    file.workers[idx] = record;
  } else {
    file.workers.push(record);
  }
  await writeJsonFile(filePath, file);
  return record;
}

export async function updateWorkerStatus(
  dataDir: string,
  workerId: string,
  update: { currentJobs?: number; status?: WorkerRecord["status"]; lastSeenAt?: string }
): Promise<void> {
  const filePath = workersPath(dataDir);
  const file = await readJsonFile<WorkersFile>(filePath);
  if (!file) return;
  const w = file.workers.find((x) => x.workerId === workerId);
  if (!w) return;
  if (update.currentJobs !== undefined) w.currentJobs = update.currentJobs;
  if (update.status !== undefined) w.status = update.status;
  if (update.lastSeenAt !== undefined) w.lastSeenAt = update.lastSeenAt;
  await writeJsonFile(filePath, file);
}
