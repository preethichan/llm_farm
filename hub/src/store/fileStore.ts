/**
 * Atomic file-based JSON store with per-file mutex for safe concurrent access.
 */
import fs from "node:fs";
import path from "node:path";

const locks = new Map<string, Promise<void>>();

async function lock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  let p = locks.get(key) as Promise<unknown> | undefined;
  const next = (async (): Promise<T> => {
    await p;
    return await fn();
  })();
  locks.set(key, next as Promise<void>);
  try {
    return await next;
  } finally {
    if (locks.get(key) === next) locks.delete(key);
  }
}

function ensureDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export async function readJsonFile<T>(filePath: string): Promise<T | null> {
  return lock(filePath, async () => {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as T;
  });
}

export async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  return lock(filePath, async () => {
    ensureDir(filePath);
    const tmpPath = filePath + ".tmp." + process.pid + "." + Date.now();
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
  });
}
