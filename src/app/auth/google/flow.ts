import { createHash } from "node:crypto";

export const GOOGLE_FLOW_COOKIE = "capsu_google_flow";
export const GOOGLE_CALLBACK_PATH = "/auth/google/callback";

export type GoogleFlow = {
  mode: "login" | "register" | "link";
  state: string;
  verifier: string;
  session?: string;
  requested_role?: string;
  requested_campus_id?: string;
};

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

export function googleReturnPath(mode: GoogleFlow["mode"]) {
  return mode === "link" ? "/account" : mode === "register" ? "/register" : "/login";
}
