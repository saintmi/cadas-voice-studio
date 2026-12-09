import { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { verifyStudioPassword } from "./config";

/**
 * Human operators keep using the studio password.
 * Trusted CADAS automation uses a server-side bearer token.
 * Never expose this token to browser code or student HTML.
 */
export function isAuthorizedStudioRequest(request: NextRequest): boolean {
  const configured = process.env.CADAS_AUTOMATION_TOKEN ?? "";
  const supplied =
    request.headers.get("x-cadas-automation-token") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";

  if (configured.length >= 32 && supplied.length === configured.length) {
    const a = Buffer.from(supplied, "utf8");
    const b = Buffer.from(configured, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  return verifyStudioPassword(request.headers.get("x-studio-password"));
}
