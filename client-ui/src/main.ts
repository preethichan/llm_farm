/**
 * Client chat UI – simple chat page that calls the Hub
 * `/v1/chat/completions` endpoint with a client API key.
 *
 * Configuration (via Vite env or inline defaults for local dev):
 * - VITE_HUB_URL: base URL of the hub (e.g. http://localhost:3443)
 * - VITE_CLIENT_API_KEY: default client API key
 * - VITE_MODEL: default model name (e.g. qwen2.5)
 */

type ChatMessage = { role: "user" | "assistant"; content: string };

interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
}

interface ChatCompletionChoice {
  index: number;
  message?: { role?: string; content?: string };
  finish_reason?: string;
}

interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
}

const HUB_URL = (import.meta as any).env?.VITE_HUB_URL || "http://localhost:3443";
const DEFAULT_MODEL = (import.meta as any).env?.VITE_MODEL || "qwen2.5";
const DEFAULT_API_KEY = (import.meta as any).env?.VITE_CLIENT_API_KEY || "";

const app = document.getElementById("app")!;

app.innerHTML = `
  <style>
    :root {
      color-scheme: dark;
      --bg: #020617;
      --bg-elevated: #020617;
      --border-subtle: #1e293b;
      --accent: #38bdf8;
      --accent-soft: rgba(56,189,248,0.08);
      --accent-strong: rgba(56,189,248,0.18);
      --text: #e5e7eb;
      --text-muted: #9ca3af;
      --danger: #f97373;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
      background: radial-gradient(circle at top, #0f172a 0, #020617 55%);
      color: var(--text);
    }
    .page {
      min-height: 100vh;
      display: flex;
      align-items: stretch;
      justify-content: center;
      padding: 16px;
    }
    .shell {
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 960px;
      margin: auto;
      border-radius: 24px;
      background: linear-gradient(135deg, rgba(15,23,42,0.98), rgba(15,23,42,0.92));
      box-shadow:
        0 24px 80px rgba(15,23,42,0.85),
        0 0 0 1px rgba(15,23,42,0.9);
      overflow: hidden;
      border: 1px solid rgba(148,163,184,0.18);
    }
    .header {
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid var(--border-subtle);
      backdrop-filter: blur(16px);
      background: radial-gradient(circle at top left, rgba(56,189,248,0.18), transparent 55%);
    }
    .badge {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      background: radial-gradient(circle at 30% 30%, #e0f2fe, #0ea5e9);
      box-shadow:
        0 0 0 1px rgba(15,23,42,0.9),
        0 0 40px rgba(56,189,248,0.6);
    }
    .title-block {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .title {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.02em;
      display: flex;
      align-items: baseline;
      gap: 6px;
      white-space: nowrap;
    }
    .title span.sub {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
    }
    .subtitle {
      font-size: 12px;
      color: var(--text-muted);
    }
    .header-right {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      color: var(--text-muted);
    }
    .pill {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(148,163,184,0.35);
      background: radial-gradient(circle at top, rgba(15,23,42,0.95), rgba(15,23,42,0.85));
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .pill .dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #22c55e;
      box-shadow: 0 0 12px rgba(34,197,94,0.9);
    }
    .main {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 16px 14px;
      min-height: 320px;
    }
    .top-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-bottom: 4px;
    }
    .top-row-group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    label {
      font-size: 11px;
      color: var(--text-muted);
    }
    .input, .input-sm {
      border-radius: 999px;
      border: 1px solid rgba(148,163,184,0.45);
      background: radial-gradient(circle at top, rgba(15,23,42,0.96), rgba(15,23,42,0.9));
      color: var(--text);
      padding: 6px 12px;
      font-size: 12px;
      outline: none;
      min-width: 0;
    }
    .input-sm {
      padding: 4px 10px;
      font-size: 11px;
    }
    .input::placeholder, .input-sm::placeholder {
      color: rgba(148,163,184,0.8);
    }
    .input:focus, .input-sm:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 1px rgba(56,189,248,0.45);
    }
    .model-input {
      width: 170px;
    }
    .key-input {
      min-width: 240px;
      max-width: 280px;
    }
    .messages {
      flex: 1;
      border-radius: 18px;
      border: 1px solid var(--border-subtle);
      background: radial-gradient(circle at top, #020617, #020617);
      padding: 10px 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
    }
    .message {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      max-width: 100%;
    }
    .message.user {
      justify-content: flex-end;
    }
    .bubble {
      padding: 8px 11px;
      border-radius: 14px;
      max-width: 78%;
      line-height: 1.4;
      word-wrap: break-word;
      border: 1px solid transparent;
    }
    .bubble.user {
      background: radial-gradient(circle at top left, var(--accent), #0ea5e9);
      color: #0b1120;
      border-color: rgba(8,47,73,0.6);
    }
    .bubble.assistant {
      background: radial-gradient(circle at top left, rgba(30,64,175,0.65), rgba(15,23,42,0.9));
      border-color: rgba(148,163,184,0.28);
      color: var(--text);
    }
    .role-pill {
      font-size: 10px;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid rgba(148,163,184,0.45);
      color: var(--text-muted);
      margin-bottom: 2px;
    }
    .empty-state {
      margin: auto;
      text-align: center;
      color: var(--text-muted);
      font-size: 13px;
    }
    .empty-state strong {
      color: var(--text);
      font-weight: 500;
    }
    .footer {
      padding: 10px 14px 14px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: radial-gradient(circle at bottom, rgba(15,23,42,0.96), rgba(15,23,42,0.94));
    }
    .input-row {
      display: flex;
      gap: 8px;
      align-items: flex-end;
    }
    .textarea-wrap {
      position: relative;
      flex: 1;
    }
    textarea {
      width: 100%;
      resize: none;
      min-height: 40px;
      max-height: 120px;
      padding: 9px 12px 9px 12px;
      border-radius: 16px;
      border: 1px solid rgba(148,163,184,0.55);
      background: radial-gradient(circle at top, rgba(15,23,42,0.98), rgba(15,23,42,0.92));
      color: var(--text);
      outline: none;
      font-size: 13px;
      line-height: 1.4;
    }
    textarea::placeholder {
      color: rgba(148,163,184,0.85);
    }
    textarea:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 1px rgba(56,189,248,0.5);
    }
    .send-btn {
      border-radius: 999px;
      border: none;
      background: radial-gradient(circle at 30% 0%, #e0f2fe, #0ea5e9);
      color: #0b1120;
      font-size: 13px;
      font-weight: 500;
      padding: 9px 16px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow:
        0 12px 30px rgba(8,47,73,0.9),
        0 0 0 1px rgba(15,23,42,0.85);
      white-space: nowrap;
    }
    .send-btn[disabled] {
      opacity: 0.6;
      cursor: default;
      box-shadow: none;
    }
    .send-btn span.icon {
      font-size: 14px;
      transform: translateY(1px);
    }
    .status-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: var(--text-muted);
    }
    .status-left {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: #22c55e;
      box-shadow: 0 0 10px rgba(34,197,94,0.9);
    }
    .status-left.loading .status-dot {
      background: var(--accent);
      box-shadow: 0 0 10px rgba(56,189,248,0.9);
    }
    .error {
      color: var(--danger);
    }
    @media (max-width: 720px) {
      .shell {
        border-radius: 20px;
      }
      .top-row {
        flex-direction: column;
        align-items: stretch;
      }
      .model-input,
      .key-input {
        width: 100%;
        max-width: none;
      }
      .header-right {
        display: none;
      }
      .messages {
        min-height: 200px;
      }
    }
  </style>
  <div class="page">
    <div class="shell">
      <header class="header">
        <div class="badge" aria-hidden="true"></div>
        <div class="title-block">
          <div class="title">
            <span>LLM Farm</span>
            <span class="sub">Client chat</span>
          </div>
          <div class="subtitle">Talk to your hub-backed model using a simple web UI.</div>
        </div>
        <div class="header-right">
          <div class="pill">
            <div class="dot"></div>
            <span id="hub-label">Hub: loading…</span>
          </div>
        </div>
      </header>
      <main class="main">
        <div class="top-row">
          <div class="top-row-group">
            <label for="model-input">Model</label>
            <input id="model-input" class="input model-input" placeholder="Model" />
          </div>
          <div class="top-row-group">
            <label for="key-input">Client API key</label>
            <input id="key-input" class="input key-input" placeholder="sk-…" />
          </div>
        </div>
        <div id="messages" class="messages">
          <div class="empty-state">
            <div><strong>Welcome.</strong> You’re connected to your hub.</div>
            <div>Set your <strong>model</strong> and <strong>API key</strong>, then ask anything.</div>
          </div>
        </div>
      </main>
      <footer class="footer">
        <div class="input-row">
          <div class="textarea-wrap">
            <textarea id="input" rows="2" placeholder="Send a message… (Shift+Enter for newline, Enter to send)"></textarea>
          </div>
          <button id="send-btn" class="send-btn">
            <span class="icon">➤</span>
            <span>Send</span>
          </button>
        </div>
        <div class="status-row">
          <div id="status-left" class="status-left">
            <span class="status-dot"></span>
            <span id="status-text">Idle</span>
          </div>
          <div id="error-text"></div>
        </div>
      </footer>
    </div>
  </div>
`;

const messagesEl = document.getElementById("messages") as HTMLDivElement;
const inputEl = document.getElementById("input") as HTMLTextAreaElement;
const sendBtn = document.getElementById("send-btn") as HTMLButtonElement;
const modelInput = document.getElementById("model-input") as HTMLInputElement;
const keyInput = document.getElementById("key-input") as HTMLInputElement;
const statusLeft = document.getElementById("status-left") as HTMLDivElement;
const statusText = document.getElementById("status-text") as HTMLSpanElement;
const errorText = document.getElementById("error-text") as HTMLDivElement;
const hubLabel = document.getElementById("hub-label") as HTMLSpanElement;

const hubLabelHost = HUB_URL.replace("https://", "").replace("http://", "");
hubLabel.textContent = `Hub: ${hubLabelHost}`;
modelInput.value = DEFAULT_MODEL;
keyInput.value = DEFAULT_API_KEY;

let isSending = false;
const chatHistory: ChatMessage[] = [];

function appendMessage(msg: ChatMessage): void {
  const empty = messagesEl.querySelector(".empty-state");
  if (empty) empty.remove();

  const row = document.createElement("div");
  row.className = `message ${msg.role}`;

  const bubble = document.createElement("div");
  bubble.className = `bubble ${msg.role}`;

  const rolePill = document.createElement("div");
  rolePill.className = "role-pill";
  rolePill.textContent = msg.role === "user" ? "You" : "Assistant";

  const text = document.createElement("div");
  text.textContent = msg.content;

  bubble.appendChild(rolePill);
  bubble.appendChild(text);
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function setStatus(text: string, loading: boolean): void {
  statusText.textContent = text;
  if (loading) {
    statusLeft.classList.add("loading");
  } else {
    statusLeft.classList.remove("loading");
  }
}

function setError(text: string): void {
  if (!text) {
    errorText.textContent = "";
    errorText.className = "";
    return;
  }
  errorText.textContent = text;
  errorText.className = "error";
}

async function send(): Promise<void> {
  if (isSending) return;
  const content = inputEl.value.trim();
  if (!content) return;

  const apiKey = keyInput.value.trim();
  if (!apiKey) {
    setError("Client API key is required.");
    keyInput.focus();
    return;
  }

  const model = modelInput.value.trim() || DEFAULT_MODEL;

  setError("");
  isSending = true;
  sendBtn.disabled = true;
  inputEl.disabled = true;
  setStatus("Waiting for response…", true);

  const userMsg: ChatMessage = { role: "user", content };
  chatHistory.push(userMsg);
  appendMessage(userMsg);
  inputEl.value = "";

  const body: ChatCompletionRequest = {
    model,
    messages: chatHistory,
  };

  try {
    const res = await fetch(`${HUB_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Hub error ${res.status}: ${text}`);
    }
    const data = (await res.json()) as ChatCompletionResponse;
    const contentOut = data.choices?.[0]?.message?.content ?? "";
    const assistantMsg: ChatMessage = { role: "assistant", content: contentOut || "[empty response]" };
    chatHistory.push(assistantMsg);
    appendMessage(assistantMsg);
    setStatus("Idle", false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setError(msg);
    setStatus("Request failed", false);
  } finally {
    isSending = false;
    sendBtn.disabled = false;
    inputEl.disabled = false;
    inputEl.focus();
  }
}

sendBtn.addEventListener("click", () => {
  void send();
});

inputEl.addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    void send();
  }
});

// Basic state persistence for convenience in one browser
try {
  const savedKey = window.localStorage.getItem("llm_farm_client_key");
  if (!keyInput.value && savedKey) keyInput.value = savedKey;
  keyInput.addEventListener("change", () => {
    window.localStorage.setItem("llm_farm_client_key", keyInput.value.trim());
  });
} catch {
  // ignore storage errors
}
