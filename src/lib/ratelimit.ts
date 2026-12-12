import { createHash } from "node:crypto";
import { rateLimits } from "./mongodb";

/**
 * Fixed-window rate limiter backed by MongoDB so it works across serverless instances
 * (an in-memory counter would reset on every cold start). Only a salted hash of the IP is stored,
 * and the TTL index deletes each counter when its window ends.
 */
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 600) * 1000;
const MAX = Number(process.env.RATE_LIMIT_MAX || 5);

export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("x-real-ip") || fwd || "unknown";
  return createHash("sha256").update(`${process.env.RATE_LIMIT_SALT || "viga"}:${ip}`).digest("hex").slice(0, 32);
}

export async function hitRateLimit(req: Request): Promise<{ limited: boolean; retryAfter: number }> {
  const col = await rateLimits();
  const now = Date.now();
  const bucket = Math.floor(now / WINDOW_MS);
  const key = `contact:${clientKey(req)}:${bucket}`;
  const doc = await col.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * WINDOW_MS + 60_000) } },
    { upsert: true, returnDocument: "after" },
  );
  const count = doc?.count ?? 1;
  return { limited: count > MAX, retryAfter: Math.max(1, Math.ceil(((bucket + 1) * WINDOW_MS - now) / 1000)) };
}
