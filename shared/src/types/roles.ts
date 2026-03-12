/**
 * Role-based access control roles.
 */
export type Role = "client" | "worker" | "sysadmin";

export const ROLES: Role[] = ["client", "worker", "sysadmin"];

export function isRole(s: string): s is Role {
  return ROLES.includes(s as Role);
}
