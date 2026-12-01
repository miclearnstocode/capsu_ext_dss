import type { User } from "./client";

export function dashboardPath(role: User["role"]) {
  return role === "Admin" ? "/admin" : "/";
}
