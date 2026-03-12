/**
 * OpenAI-compatible API backend (for testing or remote models).
 */
import type { InferenceJob, ChatMessage } from "shared";
import type { RunResult } from "./types.js";

export interface OpenAIConfig {
  baseUrl?: string; // default https://api.openai.com/v1
  apiKey: string;
}

export function createOpenAIBackend(config: OpenAIConfig): {
  run(job: InferenceJob): Promise<RunResult>;
} {
  const base = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");

  return {
    async run(job: InferenceJob): Promise<RunResult> {
      const start = Date.now();
      if (job.messages && job.messages.length > 0) {
        return runChat(base, config.apiKey, job, start);
      }
      if (job.prompt !== undefined) {
        return runCompletion(base, config.apiKey, job, start);
      }
      if (job.input !== undefined) {
        return runEmbeddings(base, config.apiKey, job, start);
      }
      return { output: "", error: "OpenAI backend: no messages, prompt, or input in job" };
    },
  };
}

async function runChat(
  baseUrl: string,
  apiKey: string,
  job: InferenceJob,
  start: number
): Promise<RunResult> {
  const url = `${baseUrl}/chat/completions`;
  const body = {
    model: job.model,
    messages: job.messages as ChatMessage[],
    max_tokens: (job.params?.max_tokens as number) ?? 512,
    temperature: (job.params?.temperature as number) ?? 0.7,
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `OpenAI chat failed ${res.status}: ${text}` };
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

async function runCompletion(
  baseUrl: string,
  apiKey: string,
  job: InferenceJob,
  start: number
): Promise<RunResult> {
  const url = `${baseUrl}/completions`;
  const body = {
    model: job.model,
    prompt: job.prompt,
    max_tokens: (job.params?.max_tokens as number) ?? 512,
    temperature: (job.params?.temperature as number) ?? 0.7,
  };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: "", error: `OpenAI completion failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as { choices?: Array<{ text?: string }>; usage?: { total_tokens?: number } };
    const text = data.choices?.[0]?.text ?? "";
    return {
      output: text,
      metrics: {
        totalTokens: data.usage?.total_tokens,
        latencyMs: Date.now() - start,
        model: job.model,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: "", error: message };
  }
}

async function runEmbeddings(
  baseUrl: string,
  apiKey: string,
  job: InferenceJob,
  start: number
): Promise<RunResult> {
  const url = `${baseUrl}/embeddings`;
  const input = job.input;
  const body = { model: job.model, input };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      return { output: [], error: `OpenAI embeddings failed ${res.status}: ${text}` };
    }
    const data = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
    const embeddings = (data.data ?? []).map((d) => d.embedding ?? []);
    return {
      output: embeddings,
      metrics: { latencyMs: Date.now() - start, model: job.model },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { output: [], error: message };
  }
}
