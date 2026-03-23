/**
 * Admin UI – manage accounts, API keys, workers, metrics, and logs.
 *
 * Config (env or defaults):
 * - VITE_HUB_URL: hub base URL (e.g. http://localhost:3443)
 * - VITE_ADMIN_API_KEY: default sysadmin API key (optional; can set in UI)
 */

type Role = "client" | "worker" | "sysadmin";

interface Account {
  id: string;
  username: string;
  passwordHash: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ApiKeyRecord {
  id: string;
  accountId: string;
  name?: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

interface WorkerRecord {
  workerId: string;
  hostname: string;
  supportedModels: string[];
  maxConcurrentJobs: number;
  currentJobs: number;
  status: string;
  lastSeenAt: string;
  registeredAt: string;
}

const HUB_URL = (import.meta as { env?: { VITE_HUB_URL?: string } }).env?.VITE_HUB_URL ?? "http://localhost:3443";

const app = document.getElementById("app")!;

function getApiKey(): string {
  try {
    return window.localStorage.getItem("llm_farm_admin_key") ?? "";
  } catch {
    return "";
  }
}

function setApiKey(key: string): void {
  try {
    window.localStorage.setItem("llm_farm_admin_key", key);
  } catch {
    /* ignore */
  }
}

// ----- Markup and styles -----
app.innerHTML = `
  <style>
    :root {
      color-scheme: dark;
      --bg: #0f172a;
      --bg-card: #1e293b;
      --border: #334155;
      --text: #e2e8f0;
      --text-muted: #94a3b8;
      --accent: #38bdf8;
      --danger: #f87171;
      --success: #4ade80;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); }
    .page { min-height: 100vh; padding: 16px; max-width: 1200px; margin: 0 auto; }
    .header {
      display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px;
      padding: 12px 16px; background: var(--bg-card); border-radius: 12px; border: 1px solid var(--border);
    }
    .header h1 { margin: 0; font-size: 18px; }
    .header .config { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-left: auto; }
    .header label { font-size: 12px; color: var(--text-muted); }
    .header input {
      padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border); background: #0f172a; color: var(--text);
      font-size: 12px; min-width: 180px;
    }
    .tabs { display: flex; gap: 4px; margin-bottom: 12px; }
    .tabs button {
      padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-card);
      color: var(--text); cursor: pointer; font-size: 13px;
    }
    .tabs button.active { background: var(--accent); color: #0f172a; border-color: var(--accent); }
    .panel { display: none; padding: 16px; background: var(--bg-card); border-radius: 12px; border: 1px solid var(--border); }
    .panel.active { display: block; }
    .error { color: var(--danger); font-size: 13px; margin-top: 8px; }
    .table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .table th, .table td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); }
    .table th { color: var(--text-muted); font-weight: 600; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; }
    .badge.sysadmin { background: #7c3aed33; color: #a78bfa; }
    .badge.worker { background: #0ea5e933; color: #38bdf8; }
    .badge.client { background: #22c55e33; color: #4ade80; }
    .btn {
      padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text);
      cursor: pointer; font-size: 12px;
    }
    .btn.primary { background: var(--accent); color: #0f172a; border-color: var(--accent); }
    .btn.danger { background: var(--danger); color: #fff; border-color: var(--danger); }
    .form-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin-bottom: 12px; }
    .form-row label { display: block; font-size: 11px; color: var(--text-muted); margin-bottom: 2px; }
    .form-row input, .form-row select { padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border); background: #0f172a; color: var(--text); font-size: 12px; }
    .keys-sub { margin-top: 8px; padding: 8px; background: #0f172a; border-radius: 8px; font-size: 12px; }
    .keys-sub .key-row { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
    .keys-sub .key-row.revoked { opacity: 0.6; }
    .new-key-msg { color: var(--success); font-size: 12px; margin-top: 4px; word-break: break-all; }
    .metric-card { display: inline-block; padding: 12px 16px; background: #0f172a; border-radius: 8px; margin-right: 12px; margin-bottom: 8px; }
    .metric-card strong { font-size: 18px; }
    .text-muted { color: var(--text-muted); }
    .log-entries { max-height: 300px; overflow-y: auto; font-family: ui-monospace, monospace; font-size: 11px; }
    .log-entries .entry { padding: 4px 8px; border-bottom: 1px solid var(--border); }
  </style>
  <div class="page">
    <header class="header">
      <h1>LLM Farm Admin</h1>
      <div class="config">
        <label>Hub</label>
        <input id="hub-url" type="text" value="${HUB_URL.replace(/"/g, "&quot;")}" placeholder="http://localhost:3443" />
        <label>Admin API key</label>
        <input id="admin-key" type="password" placeholder="sk-…" />
      </div>
    </header>
    <div class="tabs">
      <button type="button" data-tab="accounts">Accounts</button>
      <button type="button" data-tab="workers">Workers</button>
      <button type="button" data-tab="metrics">Metrics & Logs</button>
    </div>
    <div id="panel-accounts" class="panel">
      <div id="accounts-content"></div>
      <div class="form-row" style="margin-top:16px">
        <div><label>Username</label><input id="new-username" placeholder="username" /></div>
        <div><label>Password hash</label><input id="new-password-hash" placeholder="any string" /></div>
        <div><label>Role</label><select id="new-role"><option value="client">client</option><option value="worker">worker</option><option value="sysadmin">sysadmin</option></select></div>
        <div><button type="button" class="btn primary" id="btn-create-account">Create account</button></div>
      </div>
      <div id="accounts-error" class="error"></div>
    </div>
    <div id="panel-workers" class="panel">
      <div id="workers-content"></div>
      <div id="workers-error" class="error"></div>
    </div>
    <div id="panel-metrics" class="panel">
      <div id="metrics-content"></div>
      <div id="metrics-error" class="error"></div>
    </div>
  </div>
`;

// Use a single hub URL reference that can be updated from the input
let currentHubUrl = HUB_URL;
const hubUrlInput = document.getElementById("hub-url") as HTMLInputElement;
const adminKeyInput = document.getElementById("admin-key") as HTMLInputElement;
adminKeyInput.value = getApiKey();
hubUrlInput.addEventListener("change", () => { currentHubUrl = hubUrlInput.value.trim() || HUB_URL; });
adminKeyInput.addEventListener("change", () => setApiKey(adminKeyInput.value.trim()));
adminKeyInput.addEventListener("blur", () => setApiKey(adminKeyInput.value.trim()));

// Override adminFetch to use current hub URL and key from input
async function fetchAdmin<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const base = (hubUrlInput.value.trim() || currentHubUrl || HUB_URL).replace(/\/$/, "");
  const key = adminKeyInput.value.trim() || getApiKey();
  if (!key) throw new Error("Admin API key required");
  const res = await fetch(`${base}${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(opts.headers as Record<string, string>),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Hub ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// Tabs
const panels = { accounts: app.querySelector("#panel-accounts")!, workers: app.querySelector("#panel-workers")!, metrics: app.querySelector("#panel-metrics")! };
document.querySelectorAll(".tabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = (btn as HTMLElement).dataset.tab!;
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    Object.entries(panels).forEach(([k, p]) => p.classList.toggle("active", k === tab));
    if (tab === "accounts") loadAccounts();
    if (tab === "workers") loadWorkers();
    if (tab === "metrics") loadMetrics();
  });
});

function showError(elId: string, msg: string): void {
  const el = document.getElementById(elId);
  if (el) el.textContent = msg;
}

function clearError(elId: string): void {
  showError(elId, "");
}

// ----- Accounts -----
async function loadAccounts(): Promise<void> {
  const content = document.getElementById("accounts-content")!;
  const errEl = document.getElementById("accounts-error")!;
  errEl.textContent = "";
  try {
    const { accounts } = await fetchAdmin<{ accounts: Account[] }>("/admin/accounts");
    if (accounts.length === 0) {
      content.innerHTML = "<p class=\"text-muted\">No accounts yet. Create one below.</p>";
      return;
    }
    content.innerHTML = `
      <table class="table">
        <thead><tr><th>Id</th><th>Username</th><th>Role</th><th>Disabled</th><th>Actions</th></tr></thead>
        <tbody>
          ${accounts
            .map(
              (a) => `
            <tr>
              <td>${escapeHtml(a.id)}</td>
              <td>${escapeHtml(a.username)}</td>
              <td><span class="badge ${a.role}">${a.role}</span></td>
              <td>${a.disabled ? "Yes" : "No"}</td>
              <td><button type="button" class="btn" data-account-id="${escapeHtml(a.id)}" data-account-name="${escapeHtml(a.username)}">Manage keys</button></td>
            </tr>
            <tr id="keys-row-${escapeHtml(a.id)}" style="display:none"><td colspan="5"><div class="keys-sub" id="keys-${escapeHtml(a.id)}"></div></td></tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
    content.querySelectorAll("button[data-account-id]").forEach((b) => {
      b.addEventListener("click", () => toggleKeys((b as HTMLElement).dataset.accountId!));
    });
  } catch (e) {
    errEl.textContent = e instanceof Error ? e.message : String(e);
  }
}

function escapeHtml(s: string): string {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

async function toggleKeys(accountId: string): Promise<void> {
  const row = document.getElementById(`keys-row-${accountId}`)!;
  const sub = document.getElementById(`keys-${accountId}`)!;
  if (row.style.display === "table-cell") {
    row.style.display = "none";
    return;
  }
  row.style.display = "table-cell";
  sub.innerHTML = "Loading…";
  try {
    const { keys } = await fetchAdmin<{ keys: ApiKeyRecord[] }>(`/admin/accounts/${accountId}/keys`);
    sub.innerHTML = `
      <div><strong>API keys</strong></div>
      ${keys.length === 0 ? "<p>No keys.</p>" : ""}
      ${keys
        .map(
          (k) => `
        <div class="key-row ${k.revokedAt ? "revoked" : ""}">
          <span>${escapeHtml(k.id)}</span>
          <span>${escapeHtml(k.name ?? "")}</span>
          ${k.revokedAt ? "<span>Revoked</span>" : `<button type="button" class="btn danger revoke-key" data-key-id="${escapeHtml(k.id)}">Revoke</button>`}
        </div>
      `
        )
        .join("")}
      <div style="margin-top:8px">
        <input id="new-key-name-${accountId}" placeholder="Key name" size="20" />
        <button type="button" class="btn primary create-key" data-account-id="${accountId}">Create key</button>
      </div>
      <div id="new-key-msg-${accountId}" class="new-key-msg"></div>
    `;
    sub.querySelectorAll(".revoke-key").forEach((b) => {
      b.addEventListener("click", () => revokeKey((b as HTMLElement).dataset.keyId!));
    });
    sub.querySelector(".create-key")?.addEventListener("click", () => createKey(accountId));
  } catch (e) {
    sub.innerHTML = `<span class="error">${escapeHtml(e instanceof Error ? e.message : String(e))}</span>`;
  }
}

async function revokeKey(keyId: string): Promise<void> {
  try {
    await fetchAdmin(`/admin/keys/${keyId}`, { method: "DELETE" });
    loadAccounts();
  } catch (e) {
    showError("accounts-error", e instanceof Error ? e.message : String(e));
  }
}

async function createKey(accountId: string): Promise<void> {
  const nameInput = document.getElementById(`new-key-name-${accountId}`) as HTMLInputElement;
  const msgEl = document.getElementById(`new-key-msg-${accountId}`);
  if (!msgEl) return;
  msgEl.textContent = "";
  try {
    const body = nameInput?.value?.trim() ? { name: nameInput.value.trim() } : {};
    const data = await fetchAdmin<{ key: string; keyId: string }>(`/admin/accounts/${accountId}/keys`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    msgEl.textContent = `Created key (copy now; shown once): ${data.key}`;
    if (nameInput) nameInput.value = "";
  } catch (e) {
    msgEl.textContent = e instanceof Error ? e.message : String(e);
    msgEl.classList.add("error");
  }
}

document.getElementById("btn-create-account")!.addEventListener("click", async () => {
  const username = (document.getElementById("new-username") as HTMLInputElement).value.trim();
  const passwordHash = (document.getElementById("new-password-hash") as HTMLInputElement).value.trim();
  const role = (document.getElementById("new-role") as HTMLSelectElement).value as Role;
  clearError("accounts-error");
  if (!username || !passwordHash) {
    showError("accounts-error", "Username and password hash required.");
    return;
  }
  try {
    await fetchAdmin("/admin/accounts", {
      method: "POST",
      body: JSON.stringify({ username, passwordHash, role }),
    });
    (document.getElementById("new-username") as HTMLInputElement).value = "";
    (document.getElementById("new-password-hash") as HTMLInputElement).value = "";
    loadAccounts();
  } catch (e) {
    showError("accounts-error", e instanceof Error ? e.message : String(e));
  }
});

// ----- Workers -----
async function loadWorkers(): Promise<void> {
  const content = document.getElementById("workers-content")!;
  const errEl = document.getElementById("workers-error")!;
  errEl.textContent = "";
  try {
    const { workers } = await fetchAdmin<{ workers: WorkerRecord[] }>("/admin/workers");
    if (workers.length === 0) {
      content.innerHTML = "<p>No workers registered.</p>";
      return;
    }
    content.innerHTML = `
      <table class="table">
        <thead><tr><th>Worker ID</th><th>Hostname</th><th>Models</th><th>Status</th><th>Jobs</th><th>Last seen</th></tr></thead>
        <tbody>
          ${workers
            .map(
              (w) => `
            <tr>
              <td>${escapeHtml(w.workerId)}</td>
              <td>${escapeHtml(w.hostname)}</td>
              <td>${escapeHtml((w.supportedModels ?? []).join(", ") || "—")}</td>
              <td>${escapeHtml(w.status ?? "—")}</td>
              <td>${w.currentJobs ?? 0} / ${w.maxConcurrentJobs ?? 0}</td>
              <td>${escapeHtml(w.lastSeenAt ? new Date(w.lastSeenAt).toLocaleString() : "—")}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  } catch (e) {
    errEl.textContent = e instanceof Error ? e.message : String(e);
  }
}

// ----- Metrics & Logs -----
async function loadMetrics(): Promise<void> {
  const content = document.getElementById("metrics-content")!;
  const errEl = document.getElementById("metrics-error")!;
  errEl.textContent = "";
  try {
    const metrics = await fetchAdmin<{ queueDepth: number }>("/admin/metrics");
    const errRes = await fetchAdmin<{ entries: { ts: string; message: string }[] }>("/admin/logs/errors?limit=50");
    content.innerHTML = `
      <div class="metric-card"><strong>Queue depth</strong><br/>${metrics.queueDepth ?? 0} pending</div>
      <h3 style="margin-top:16px">Error log (last 50)</h3>
      <div class="log-entries">
        ${(errRes.entries ?? []).length === 0 ? "<p>No entries.</p>" : ""}
        ${(errRes.entries ?? [])
          .map((e) => `<div class="entry">${escapeHtml(e.ts)} ${escapeHtml(e.message)}</div>`)
          .join("")}
      </div>
    `;
  } catch (e) {
    errEl.textContent = e instanceof Error ? e.message : String(e);
  }
}

// Default tab
(document.querySelector(".tabs button[data-tab=\"accounts\"]") as HTMLElement).click();
