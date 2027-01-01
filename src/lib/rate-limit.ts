import { createHmac } from "crypto";
import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

// Fallback used only when the DB limiter is unavailable (per-instance, resets on cold start).
const memory = new Map<string, number[]>();

function isLimitedInMemory(key: string, max: number, windowSeconds: number): boolean {
  const now = Date.now();
  const hits = (memory.get(key) ?? []).filter((t) => now - t < windowSeconds * 1000);
  if (hits.length >= max) return true;
  hits.push(now);
  memory.set(key, hits);
  return false;
}

/**
 * Count a hit for `scope` + `subject` (IP, e-mail) and report whether the limit is exceeded.
 * Shared across serverless instances via Postgres (migration 030); the subject is stored only as a keyed hash.
 */
export async function isRateLimited(scope: string, subject: string, max: number, windowSeconds: number): Promise<boolean> {
  const hash = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!).update(subject).digest("hex");
  const key = `${scope}:${hash}`;
  const admin = await createServiceClient();
  const { data, error } = await admin.rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    console.error(`[rate-limit] ${scope} DB limiter failed, using memory: ${error.message}`);
    return isLimitedInMemory(key, max, windowSeconds);
  }
  return data;
}

export function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
