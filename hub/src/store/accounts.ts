import path from "node:path";
import type { Account, CreateAccountInput, UpdateAccountInput } from "shared";
import { readJsonFile, writeJsonFile } from "./fileStore.js";

const FILENAME = "accounts.json";

interface AccountsFile {
  accounts: Account[];
  nextId: number;
}

function accountsPath(dataDir: string): string {
  return path.join(dataDir, FILENAME);
}

export async function listAccounts(dataDir: string): Promise<Account[]> {
  const file = await readJsonFile<AccountsFile>(accountsPath(dataDir));
  return file?.accounts ?? [];
}

export async function getAccountById(dataDir: string, id: string): Promise<Account | null> {
  const accounts = await listAccounts(dataDir);
  return accounts.find((a) => a.id === id) ?? null;
}

export async function getAccountByUsername(dataDir: string, username: string): Promise<Account | null> {
  const accounts = await listAccounts(dataDir);
  return accounts.find((a) => a.username === username) ?? null;
}

export async function createAccount(dataDir: string, input: CreateAccountInput): Promise<Account> {
  const filePath = accountsPath(dataDir);
  let file = await readJsonFile<AccountsFile>(filePath);
  if (!file) file = { accounts: [], nextId: 1 };
  const id = "acc_" + String(file.nextId++);
  const now = new Date().toISOString();
  const account: Account = {
    id,
    username: input.username,
    passwordHash: input.passwordHash,
    role: input.role,
    disabled: false,
    createdAt: now,
    updatedAt: now,
  };
  file.accounts.push(account);
  await writeJsonFile(filePath, file);
  return account;
}

export async function updateAccount(
  dataDir: string,
  id: string,
  input: UpdateAccountInput
): Promise<Account | null> {
  const filePath = accountsPath(dataDir);
  const file = await readJsonFile<AccountsFile>(filePath);
  if (!file) return null;
  const idx = file.accounts.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  const now = new Date().toISOString();
  if (input.disabled !== undefined) file.accounts[idx].disabled = input.disabled;
  file.accounts[idx].updatedAt = now;
  await writeJsonFile(filePath, file);
  return file.accounts[idx];
}
