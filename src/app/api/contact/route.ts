import { NextResponse } from "next/server";
import { inquiries, NotConfiguredError } from "@/lib/mongodb";
import { validateInquiry } from "@/lib/validation";
import { sendInquiryEmail } from "@/lib/email";
import { hitRateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 20_000;
const noStore = { "Cache-Control": "no-store" };
const json = (body: Record<string, unknown>, status: number, extra: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { ...noStore, ...extra } });

// Diagnostic logging: error type, driver code and a scrubbed message. Connection strings, keys and
// visitor details are never logged (URIs and re_ keys are redacted from the message defensively).
const scrub = (m: string) =>
  m
    .replace(/mongodb(\+srv)?:\/\/\S+/gi, "[mongodb-uri]")
    .replace(/re_[A-Za-z0-9_]{8,}/g, "[resend-key]")
    .slice(0, 300);
const logFail = (stage: string, err: unknown) => {
  if (err instanceof NotConfiguredError) return console.error(`[contact] ${stage} failed: not configured — ${err.message}`);
  const e = err as { name?: string; code?: string | number; codeName?: string; message?: string };
  console.error(`[contact] ${stage} failed: ${e?.name ?? "Error"}`, JSON.stringify({ code: e?.code ?? null, codeName: e?.codeName ?? null, message: scrub(String(e?.message ?? "")) }));
};

/**
 * POST /api/contact — the only inquiry endpoint. There is deliberately no GET/list/read route:
 * inquiries are read by the owner in MongoDB Atlas, never over HTTP.
 */
export async function POST(req: Request) {
  // 1. Parse (bounded, JSON only)
  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return json({ ok: false, error: "invalid_request", message: "Invalid request." }, 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "invalid_request", message: "Invalid request." }, 400);
  }

  // 2. Honeypot: real visitors never see this field. Pretend success, store nothing.
  if (body && typeof body === "object" && typeof (body as Record<string, unknown>).website === "string" && (body as Record<string, string>).website.trim() !== "") {
    return json({ ok: true, notified: true }, 201);
  }

  // 3. Validate + normalise
  const parsed = validateInquiry(body);
  if (!parsed.ok) return json({ ok: false, error: "validation", message: "Please check the highlighted fields.", fields: parsed.errors }, 400);
  const inquiry = parsed.value;

  try {
    // 4. Rate limit (persistent, shared across instances)
    const rl = await hitRateLimit(req);
    if (rl.limited) {
      return json({ ok: false, error: "rate_limited", message: "Too many messages from your connection. Please try again later." }, 429, { "Retry-After": String(rl.retryAfter) });
    }

    // 5. Save once. submissionId is unique, so a retry returns the existing record instead of a duplicate.
    const col = await inquiries();
    const now = new Date();
    const saved = await col.findOneAndUpdate(
      { submissionId: inquiry.submissionId },
      {
        $setOnInsert: {
          submissionId: inquiry.submissionId,
          name: inquiry.name,
          email: inquiry.email,
          company: inquiry.company,
          projectType: inquiry.projectType,
          message: inquiry.message,
          status: "new" as const,
          createdAt: now,
          emailSentAt: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!saved) throw new Error("insert returned no document");
    if (saved.emailSentAt) return json({ ok: true, notified: true, duplicate: true }, 200);

    // 6. Notify. A failure here must not lose or duplicate the inquiry, and must be reported truthfully.
    try {
      await sendInquiryEmail(inquiry, saved.createdAt);
    } catch (err) {
      logFail("email", err);
      return json(
        { ok: true, notified: false, message: "Your message was saved, but the email notification could not be sent." },
        202,
      );
    }
    // Email accepted by Resend: record it. A failure here is only bookkeeping, the visitor is still notified.
    await col.updateOne({ submissionId: inquiry.submissionId }, { $set: { emailSentAt: new Date() } }).catch((err) => logFail("mark-notified", err));
    return json({ ok: true, notified: true }, 201);
  } catch (err) {
    logFail("storage", err);
    return json({ ok: false, error: "server_error", message: "Something went wrong on our side. Please try again, or email directly." }, 500);
  }
}
