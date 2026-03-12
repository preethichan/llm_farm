# Hub

Central API gateway and coordinator for the LLM farm. Validates clients, queues inference jobs, and dispatches work to workers.

## Run (development, HTTP)

```bash
# From repo root
npm run dev -w hub
```

Runs on port **3443** by default. Use HTTP when `USE_HTTPS=0` (default in dev).

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3443 | Listen port |
| `USE_HTTPS` | 0 (dev) | Set to 1 and provide TLS certs for HTTPS |
| `TLS_KEY_PATH` | - | Path to PEM private key (required if USE_HTTPS=1) |
| `TLS_CERT_PATH` | - | Path to PEM certificate (required if USE_HTTPS=1) |
| `ROOT_KEY` | - | Secret for encrypting API key hashes (required in production) |
| `DATA_DIR` | ./data | Directory for accounts.json, api_keys.json, workers.json |
| `LOGS_DIR` | ./logs | Directory for metrics.log, errors.log |
| `CLIENT_REQUEST_TIMEOUT_MS` | 120000 | Max wait for worker response (ms) |
| `WORKER_POLL_TIMEOUT_SECONDS` | 30 | Long-poll timeout for workers |
| `ADMIN_USERNAME` | - | First-run: create sysadmin with this username |
| `ADMIN_PASSWORD_HASH` | - | Pre-hashed password for first sysadmin |

## First run

1. Set `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` (client must send pre-hashed passwords; hash locally and set the hash here).
2. Start the hub. It will create the sysadmin account and print an API key once.
3. Use that key as `Authorization: Bearer <key>` for Admin API and to create client/worker accounts and keys.

## APIs

- **Client** (role `client`): `POST /v1/chat/completions`, `/v1/completions`, `/v1/embeddings` — OpenAI-compatible.
- **Worker** (role `worker`): `POST /worker/register`, `GET /worker/poll`, `POST /worker/response`.
- **Admin** (role `sysadmin`): `GET/POST /admin/accounts`, `GET/POST/DELETE /admin/.../keys`, `GET /admin/workers`, `GET /admin/metrics`, `GET /admin/logs/errors`, `GET /admin/logs/metrics`.

All require `Authorization: Bearer <API_KEY>` except where noted.
