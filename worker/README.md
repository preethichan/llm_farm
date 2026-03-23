# Worker

Background service that registers with the Hub, long-polls for inference jobs, runs them on a local LLM (llama.cpp, Ollama, or OpenAI), and submits results back.

## Your setup (llama.cpp on port 8080)

Your chat UI is at `http://0.0.0.0:8080/#/chat/nn63xflaa2m`. The **API** the worker uses is the server root, with **no** `#/chat/...` path:

- **LLM_BASE_URL** = `http://localhost:8080` when the worker runs on the **same machine** as the container  
- Or `http://<your-server-ip>:8080` when the worker runs on another host

The worker calls:

- `POST /v1/chat/completions` for chat jobs  
- `POST /completion` for plain prompt completion  

So set in config or env:

```bash
export LLM_BASE_URL="http://localhost:8080"
export LLM_BACKEND="llama_cpp"
export SUPPORTED_MODELS="qwen2.5"
export HUB_URL="http://<hub-host>:3443"
export HUB_API_KEY="<worker-role API key from hub>"
```

## Config

From **environment** and/or **worker.config.json** (see `worker.config.example.json`). Env overrides file. Required:

- `HUB_API_KEY` – API key for an account with role **worker** (create via Hub Admin API).

Optional:

| Variable / key   | Default              | Description                          |
|------------------|----------------------|--------------------------------------|
| HUB_URL / hubUrl | http://localhost:3443 | Hub base URL                         |
| WORKER_ID        | worker-1             | Unique worker id                     |
| WORKER_HOSTNAME  | os.hostname()        | Hostname reported to hub             |
| SUPPORTED_MODELS | qwen2.5              | Comma-separated model names          |
| MAX_CONCURRENT_JOBS | 2                 | Max jobs at once                     |
| LLM_BACKEND      | llama_cpp            | `llama_cpp` \| `ollama` \| `openai`  |
| LLM_BASE_URL     | http://localhost:8080 | LLM server base (no trailing slash, no #/chat path) |
| MODEL_ALIASES    | -                    | JSON map: client name → server name (e.g. `{"qwen2.5":"qwen2.5-7b-instruct-q4_k_m-00001-of-00002.gguf"}`) so you can use short names in API requests |
| OPENAI_API_KEY   | -                    | For `openai` backend                 |
| LOGS_DIR         | ./logs               | Request/response and error logs      |

## Run

```bash
# From repo root
npm run build -w worker
HUB_API_KEY="sk-..." npm run start -w worker

# Or with config file (put your key in worker.config.json or env)
cp worker/worker.config.example.json worker/worker.config.json
# Edit worker.config.json, then:
npm run start -w worker
```

## Logs

- `logs/requests.log` – one JSON line per request/response (requestId, model, latencyMs, success).
- `logs/errors.log` – errors (e.g. hub or LLM failures).
