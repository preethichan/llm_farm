import path from "node:path";
import crypto from "node:crypto";
import type { ApiKeyRecord, CreateApiKeyInput } from "shared";
import { encrypt, decrypt, hashApiKey } from "../crypto.js";
import { config } from "../config.js";
import { readJsonFile, writeJsonFile } from "./fileStore.js";

const FILENAME = "api_keys.json";

interface ApiKeysFile {
  keys: ApiKeyRecord[];
  nextId: number;
}

function apiKeysPath(dataDir: string): string {
  return path.join(dataDir, FILENAME);
}

export async function listApiKeys(dataDir: string): Promise<ApiKeyRecord[]> {
  const file = await readJsonFile<ApiKeysFile>(apiKeysPath(dataDir));
  return file?.keys ?? [];
}

export async function getApiKeyById(dataDir: string, keyId: string): Promise<ApiKeyRecord | null> {
  const keys = await listApiKeys(dataDir);
  return keys.find((k) => k.id === keyId && !k.revokedAt) ?? null;
}

/** Validate Bearer secret and return the key record if valid. */
export async function validateApiKey(dataDir: string, secret: string): Promise<ApiKeyRecord | null> {
  const keys = await listApiKeys(dataDir);
  const hash = hashApiKey(secret);
  for (const k of keys) {
    if (k.revokedAt) continue;
    const storedHash = config.rootKey ? decrypt(k.keyHash, config.rootKey) : k.keyHash;
    if (storedHash === hash) return k;
  }
  return null;
}

export async function createApiKey(dataDir: string, input: CreateApiKeyInput): Promise<{ record: ApiKeyRecord; rawKey: string }> {
  const filePath = apiKeysPath(dataDir);
  let file = await readJsonFile<ApiKeysFile>(filePath);
  if (!file) file = { keys: [], nextId: 1 };
  const rawKey = "sk-" + crypto.randomBytes(24).toString("hex");
  const keyHash = hashApiKey(rawKey);
  const storedHash = config.rootKey ? encrypt(keyHash, config.rootKey) : keyHash;
  const keyId = "key_" + String(file.nextId++);
  const now = new Date().toISOString();
  const record: ApiKeyRecord = {
    id: keyId,
    accountId: input.accountId,
    keyHash: storedHash,
    name: input.name,
    createdAt: now,
  };
  file.keys.push(record);
  await writeJsonFile(filePath, file);
  return { record, rawKey };
}

export async function revokeApiKey(dataDir: string, keyId: string): Promise<boolean> {
  const filePath = apiKeysPath(dataDir);
  const file = await readJsonFile<ApiKeysFile>(filePath);
  if (!file) return false;
  const k = file.keys.find((x) => x.id === keyId);
  if (!k || k.revokedAt) return false;
  k.revokedAt = new Date().toISOString();
  await writeJsonFile(filePath, file);
  return true;
}

export async function touchApiKeyLastUsed(dataDir: string, keyId: string): Promise<void> {
  const filePath = apiKeysPath(dataDir);
  const file = await readJsonFile<ApiKeysFile>(filePath);
  if (!file) return;
  const k = file.keys.find((x) => x.id === keyId);
  if (!k) return;
  k.lastUsedAt = new Date().toISOString();
  await writeJsonFile(filePath, file);
}
