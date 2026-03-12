/**
 * Crypto helpers: hash API keys, encrypt/decrypt with ROOT_KEY.
 */
import crypto from "node:crypto";

const ALG = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 16;
const TAG_LEN = 16;
const SALT = "llm-farm-hub-v1";

export function hashApiKey(secret: string): string {
  return crypto.createHash("sha256").update(secret, "utf8").digest("hex");
}

function deriveKey(rootKey: string): Buffer {
  return crypto.pbkdf2Sync(rootKey, SALT, 100000, KEY_LEN, "sha256");
}

export function encrypt(plaintext: string, rootKey: string): string {
  if (!rootKey) return plaintext;
  const key = deriveKey(rootKey);
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALG, key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decrypt(ciphertext: string, rootKey: string): string {
  if (!rootKey) return ciphertext;
  const key = deriveKey(rootKey);
  const buf = Buffer.from(ciphertext, "base64");
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const enc = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = crypto.createDecipheriv(ALG, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(enc) + decipher.final("utf8");
}
