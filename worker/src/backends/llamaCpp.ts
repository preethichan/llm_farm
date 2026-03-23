/**
 * llama.cpp server backend (e.g. your server at http://localhost:8080).
 * API is at the base URL; the #/chat/... path in the browser is the web UI only.
 */
import type { InferenceJob, ChatMessage } from "shared";
import type { RunResult } from "./types.js";

export interface LlamaCppConfig {
  baseUrl: string; // e.g. http://localhost:8080
  /** Map client model names to server model names (e.g. qwen2.5 -> full .gguf name). */
  modelAliases?: Record<string, string>;
}

function resolveModelName(jobModel: string, aliases?: Record<string, string>): string {
  return (aliases && aliases[jobModel]) || jobModel;
}

export function createLlamaCppBackend(config: LlamaCppConfig): {
  run(job: InferenceJob): Promise<RunResult>;
} {
  const base = config.baseUrl.replace(/\/$/, "");
  const aliases = config.modelAliases;

  return {
    async run(job: InferenceJob): Promise<RunResult> {
      const start = Date.now();
      const resolvedJob = {
        ...job,
        model: resolveModelName(job.model, aliases),
      };

      if (job.messages && job.messages.length > 0) {
        return runChat(base, resolvedJob, start);
      }
      if (job.prompt !== undefined) {
        return runCompletion(base, resolvedJob, start);
      }
      if (job.input !== undefined) {
        return {
          output: "",
          error: "llama.cpp backend does not support embeddings",
        };
      }
      return { output: "", error: "No messages, prompt, or input in job" };
    },
  };
}

async function runChat(
  baseUrl: string,
  job: InferenceJob & { model: string },
  start: number
): Promise<RunResult> {
  const url = `${baseUrl}/v1/chat/completions`;
  const body = {
    model: job.model,
    messages: job.messages as ChatMessage[],
    max_tokens: (job.params?.max_tokens as number) ?? 512,
    temperature: (job.params?.temperature as number) ?? 0.7,
    stop: job.params?.stop,
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `llama.cpp chat failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    const usage = data.usage;
    return {
      output: content,
      metrics: {
        promptTokens: usage?.prompt_tokens,
        completionTokens: usage?.completion_tokens,
        totalTokens: usage?.total_tokens,
        latencyMs: Date.now() - start,
        model: job.model,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: "", error: message };
  }
}

async function runCompletion(baseUrl: string, job: InferenceJob, start: number): Promise<RunResult> {
  const url = `${baseUrl}/completion`;
  const body = {
    prompt: job.prompt,
    n_predict: (job.params?.max_tokens as number) ?? 512,
    temperature: (job.params?.temperature as number) ?? 0.7,
    stop: Array.isArray(job.params?.stop) ? job.params.stop : job.params?.stop ? [job.params.stop] : undefined,
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `llama.cpp completion failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as { content?: string };
    const content = data.content ?? "";
    return {
      output: content,
      metrics: {
        latencyMs: Date.now() - start,
        model: job.model,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: "", error: message };
  }
}
