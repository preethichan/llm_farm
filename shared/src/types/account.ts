import type { Role } from "./roles.js";

/**
 * Account stored in hub (file-based). Passwords are stored as hashes only.
 */
export interface Account {
  id: string;
  username: string;
  /** Pre-hashed password (client never sends plaintext). */
  passwordHash: string;
  role: Role;
  disabled: boolean;
  createdAt: string; // ISO 8601
  updatedAt: string;
}

export interface CreateAccountInput {
  username: string;
  passwordHash: string;
  role: Role;
}

export interface UpdateAccountInput {
  disabled?: boolean;
}
