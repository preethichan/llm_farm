/**
 * API key record stored on hub. The actual key material is hashed/encrypted;
 * only a prefix might be stored for display (e.g. "sk-...abc").
 */
export interface ApiKeyRecord {
  id: string;
  accountId: string;
  /** Stored encrypted; used for validation via hash comparison. */
  keyHash: string;
  /** Optional display name or prefix (e.g. "sk-...xyz"). */
  name?: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string; // set when revoked
}

export interface CreateApiKeyInput {
  accountId: string;
  name?: string;
}

/** What the client sends: Bearer <API_KEY>. Server validates and resolves to ApiKeyRecord. */
export type ApiKeySecret = string;
