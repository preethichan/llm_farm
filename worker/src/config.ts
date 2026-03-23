/**
 * Worker config from environment and optional config file.
 * For your llama.cpp server: set LLM_BASE_URL to the server root, e.g. http://localhost:8080
 * (The #/chat/... path in the browser is the web UI; the API is at the base URL on port 8080.)
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

export type LlmBackend = "llama_cpp" | "ollama" | "openai";

export interface WorkerConfig {
  hubUrl: string;
  hubApiKey: string;
  workerId: string;
  hostname: string;
  supportedModels: string[];
  maxConcurrentJobs: number;
  llmBackend: LlmBackend;
  /** Base URL for llama.cpp or Ollama (e.g. http://localhost:8080). No trailing slash. */
  llmBaseUrl: string;
  /** For OpenAI backend: API key. */
  openaiApiKey?: string;
  /** Optional: path to log directory. */
  logsDir: string;
  /** Optional: map client-facing model names to LLM server model names (e.g. qwen2.5 -> full .gguf name). */
  modelAliases?: Record<string, string>;
}

const env = process.env;

function loadJsonConfig(configPath: string): Record<string, unknown> | null {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf8")) as Record<string, unknown>;
    }
  } catch {
    // ignore
  }
  return null;
}

export function loadConfig(): WorkerConfig {
  const configPath = env.WORKER_CONFIG_PATH ?? path.join(process.cwd(), "worker.config.json");
  const file = loadJsonConfig(configPath);

  const get = (key: string, def: string): string => {
    const envVal = env[key];
    if (envVal !== undefined && envVal !== "") return envVal.trim();
    const camel = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    const fileVal = file?.[camel] ?? file?.[key];
    if (fileVal !== undefined && fileVal !== "") return String(fileVal).trim();
    return def;
  };

  const hubUrl = get("HUB_URL", "http://localhost:3443").replace(/\/$/, "");
  const hubApiKey = get("HUB_API_KEY", "");
  const workerId = get("WORKER_ID", "worker-1");
  const hostname = get("WORKER_HOSTNAME", os.hostname());
  const modelsStr = get("SUPPORTED_MODELS", "qwen2.5");
  const supportedModels = modelsStr.split(",").map((s) => s.trim()).filter(Boolean);
  const maxConcurrentJobs = Math.max(1, parseInt(get("MAX_CONCURRENT_JOBS", "2"), 10));
  const llmBackend = (get("LLM_BACKEND", "llama_cpp") as LlmBackend) || "llama_cpp";
  const llmBaseUrl = get("LLM_BASE_URL", "http://localhost:8080").replace(/\/$/, "");
  const openaiApiKey = env.OPENAI_API_KEY ?? (file?.openaiApiKey as string | undefined);
  const logsDir = get("LOGS_DIR", "./logs");
  let modelAliases: Record<string, string> | undefined;
  const aliasesStr = env.MODEL_ALIASES ?? (file?.modelAliases != null ? JSON.stringify(file.modelAliases) : "");
  if (aliasesStr) {
    try {
      modelAliases = JSON.parse(aliasesStr) as Record<string, string>;
    } catch {
      // ignore invalid JSON
    }
  }

  if (!hubApiKey) {
    throw new Error("HUB_API_KEY (or hubApiKey in config file) is required");
  }

  return {
    hubUrl,
    hubApiKey,
    workerId,
    hostname,
    supportedModels,
    maxConcurrentJobs,
    llmBackend,
    llmBaseUrl,
    openaiApiKey,
    logsDir,
    modelAliases,
  };
}
