import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "./client";

export const SESSION_COOKIE = "capsu_session";
export const backendUrl = process.env.FLASK_API_URL || "http://127.0.0.1:5400";

export async function getSessionUser(token: string): Promise<User | null> {
  const response = await fetch(`${backendUrl}/session`, {
    headers: { cookie: `${SESSION_COOKIE}=${token}` },
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Unable to check the current session.");
  return response.json();
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(token) : null;
});
