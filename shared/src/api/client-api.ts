/**
 * Client API – OpenAI-compatible request/response shapes.
 * Base path: /v1 (e.g. /v1/chat/completions).
 */

import type { ChatMessage } from "../types/job.js";

// ----- Chat Completions -----

export interface ClientChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string | string[];
  stream?: boolean;
  /** Optional client-provided id for idempotency / tracing. */
  request_id?: string;
}

export interface ClientChatChoice {
  index: number;
  message: { role: "assistant"; content: string };
  finish_reason: string;
}

export interface ClientChatCompletionResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: ClientChatChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// ----- Text Completions -----

export interface ClientCompletionRequest {
  model: string;
  prompt: string | string[];
  suffix?: string;
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stop?: string | string[];
  stream?: boolean;
  request_id?: string;
}

export interface ClientCompletionChoice {
  index: number;
  text: string;
  finish_reason: string;
}

export interface ClientCompletionResponse {
  id: string;
  object: "text_completion";
  created: number;
  model: string;
  choices: ClientCompletionChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// ----- Embeddings -----

export interface ClientEmbeddingRequest {
  model: string;
  input: string | string[];
  request_id?: string;
}

export interface ClientEmbeddingResponse {
  object: "list";
  data: Array<{
    object: "embedding";
    index: number;
    embedding: number[];
  }>;
  model: string;
  usage?: {
    prompt_tokens: number;
    total_tokens: number;
  };
}

// ----- Error (all endpoints) -----

export interface ClientApiError {
  error: {
    message: string;
    type: string;
    code?: string;
  };
}
