import type { WorkerConfig } from "../config.js";
import type { InferenceJob } from "shared";
import type { RunResult } from "./types.js";
import { createLlamaCppBackend } from "./llamaCpp.js";
import { createOllamaBackend } from "./ollama.js";
import { createOpenAIBackend } from "./openai.js";

export type { RunResult } from "./types.js";
export { createLlamaCppBackend } from "./llamaCpp.js";
export { createOllamaBackend } from "./ollama.js";
export { createOpenAIBackend } from "./openai.js";

export function createBackend(config: WorkerConfig): (job: InferenceJob) => Promise<RunResult> {
  const backend =
    config.llmBackend === "ollama"
      ? createOllamaBackend({ baseUrl: config.llmBaseUrl })
      : config.llmBackend === "openai"
        ? createOpenAIBackend({
            baseUrl: config.llmBaseUrl || undefined,
            apiKey: config.openaiApiKey ?? "",
          })
        : createLlamaCppBackend({
            baseUrl: config.llmBaseUrl,
            modelAliases: config.modelAliases,
          });
  return (job: InferenceJob) => backend.run(job);
}
