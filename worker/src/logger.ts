/**
 * Worker file logger: requests, response times, errors.
 */
import fs from "node:fs";
import path from "node:path";

let logsDir = "./logs";

export function setLogsDir(dir: string): void {
  logsDir = dir;
}

function ensureDir(filePath: string): void {
  const d = path.dirname(filePath);
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

function append(fileName: string, line: string): void {
  const filePath = path.join(logsDir, fileName);
  ensureDir(filePath);
  fs.appendFileSync(filePath, line + "\n", "utf8");
}

export function logRequest(requestId: string, model: string, workerId: string): void {
  append(
    "requests.log",
    JSON.stringify({
      ts: new Date().toISOString(),
      type: "request",
      requestId,
      model,
      workerId,
    })
  );
}

export function logResponse(
  requestId: string,
  workerId: string,
  latencyMs: number,
  success: boolean
): void {
  append(
    "requests.log",
    JSON.stringify({
      ts: new Date().toISOString(),
      type: "response",
      requestId,
      workerId,
      latencyMs,
      success,
    })
  );
}

export function logError(message: string, err?: unknown): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    message,
    error: err instanceof Error ? err.message : String(err),
  });
  append("errors.log", line);
}
