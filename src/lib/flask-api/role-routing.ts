import type { User } from "./client";

export function dashboardPath(role: User["role"]) {
  if (role === "Evaluator") return "/evaluator";
  return role === "Admin" ? "/admin" : "/";
}
