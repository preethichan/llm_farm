/**
 * File-based logging: append JSON lines to metrics.log and errors.log.
 */
import fs from "node:fs";
import path from "node:path";
import type { MetricsEventType } from "shared";

let logsDir = "./logs";

export function setLogsDir(dir: string): void {
  logsDir = dir;
}

function ensureDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function append(fileName: string, line: string): void {
  const filePath = path.join(logsDir, fileName);
  ensureDir(filePath);
  fs.appendFileSync(filePath, line + "\n", "utf8");
}

export function logMetric(type: MetricsEventType, data: Record<string, unknown>): void {
  const line = JSON.stringify({
    type,
    ts: new Date().toISOString(),
    ...data,
  });
  append("metrics.log", line);
}

export function logError(message: string, code?: string, extra?: Record<string, unknown>): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    message,
    code,
    ...extra,
  });
  append("errors.log", line);
}

/** Read last N lines from a log file (for admin API). */
export function readErrorLogLines(limit: number): string[] {
  const filePath = path.join(logsDir, "errors.log");
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.trim().split("\n").filter(Boolean);
  return lines.slice(-limit);
}

export function readMetricsLogLines(limit: number): string[] {
  const filePath = path.join(logsDir, "metrics.log");
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.trim().split("\n").filter(Boolean);
  return lines.slice(-limit);
}
