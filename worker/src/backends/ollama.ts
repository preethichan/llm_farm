/**
 * Ollama backend (e.g. http://localhost:11434).
 */
import type { InferenceJob, ChatMessage } from "shared";
import type { RunResult } from "./types.js";

export interface OllamaConfig {
  baseUrl: string;
}

export function createOllamaBackend(config: OllamaConfig): {
  run(job: InferenceJob): Promise<RunResult>;
} {
  const base = config.baseUrl.replace(/\/$/, "");

  return {
    async run(job: InferenceJob): Promise<RunResult> {
      const start = Date.now();
      if (job.messages && job.messages.length > 0) {
        return runChat(base, job, start);
      }
      if (job.prompt !== undefined) {
        return runGenerate(base, job, start);
      }
      return { output: "", error: "Ollama backend: no messages or prompt in job" };
    },
  };
}

async function runChat(baseUrl: string, job: InferenceJob, start: number): Promise<RunResult> {
  const url = `${baseUrl}/api/chat`;
  const body = {
    model: job.model,
    messages: job.messages as ChatMessage[],
    stream: false,
    options: {
      temperature: (job.params?.temperature as number) ?? 0.7,
      num_predict: (job.params?.max_tokens as number) ?? 512,
    },
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `Ollama chat failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as {
      message?: { content?: string };
      eval_count?: number;
      prompt_eval_count?: number;
    };
    const content = data.message?.content ?? "";
    return {
      output: content,
      metrics: {
        promptTokens: data.prompt_eval_count,
        completionTokens: data.eval_count,
        totalTokens: (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0),
        latencyMs: Date.now() - start,
        model: job.model,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: "", error: message };
  }
}

async function runGenerate(baseUrl: string, job: InferenceJob, start: number): Promise<RunResult> {
  const url = `${baseUrl}/api/generate`;
  const body = {
    model: job.model,
    prompt: job.prompt,
    stream: false,
    options: {
      temperature: (job.params?.temperature as number) ?? 0.7,
      num_predict: (job.params?.max_tokens as number) ?? 512,
    },
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `Ollama generate failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as { response?: string; eval_count?: number; prompt_eval_count?: number };
    return {
      output: data.response ?? "",
      metrics: {
        promptTokens: data.prompt_eval_count,
        completionTokens: data.eval_count,
        latencyMs: Date.now() - start,
        model: job.model,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: "", error: message };
  }
}
