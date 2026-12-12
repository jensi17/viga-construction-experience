import { Resend } from "resend";
import { escapeHtml, type InquiryInput } from "./validation";
import { NotConfiguredError } from "./mongodb";

/**
 * Owner notification via Resend. Needs RESEND_API_KEY and CONTACT_FROM_EMAIL (an address on a domain
 * verified in Resend — nothing is assumed). CONTACT_EMAIL defaults to the site owner's inbox.
 */

const strip = (s: string) => s.replace(/[\r\n]+/g, " "); // header values must be single-line

export async function sendInquiryEmail(i: InquiryInput, createdAt: Date): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!key) throw new NotConfiguredError("RESEND_API_KEY is not set");
  if (!from) throw new NotConfiguredError("CONTACT_FROM_EMAIL is not set");
  const to = process.env.CONTACT_EMAIL || "jrghori17@gmail.com";

  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "long", timeZone: "UTC" }).format(createdAt);
  const row = (k: string, v: string) =>
    `<tr><td style="padding:8px 16px 8px 0;color:#6b6f73;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:8px 0;color:#111214">${v}</td></tr>`;

  const html = `<!doctype html><html><body style="margin:0;background:#f2f0e9;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:600px;margin:0 auto;padding:32px 24px">
  <div style="border-top:4px solid #FF6A00;background:#ffffff;padding:28px">
    <p style="margin:0 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#FF6A00">VIGA Construction Group</p>
    <h1 style="margin:0 0 20px;font-size:22px;color:#111214">New project inquiry</h1>
    <table style="border-collapse:collapse;font-size:15px;width:100%">
      ${row("Name", escapeHtml(i.name))}
      ${row("Email", `<a href="mailto:${escapeHtml(i.email)}" style="color:#111214">${escapeHtml(i.email)}</a>`)}
      ${row("Company", i.company ? escapeHtml(i.company) : "—")}
      ${row("Project type", escapeHtml(i.projectType))}
      ${row("Received", escapeHtml(when))}
    </table>
    <p style="margin:24px 0 8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#6b6f73">Message</p>
    <div style="white-space:pre-wrap;font-size:15px;line-height:1.6;color:#111214;border-left:3px solid #FF6A00;padding-left:14px">${escapeHtml(i.message)}</div>
    <p style="margin:24px 0 0;font-size:13px;color:#6b6f73">Reply to this email to answer ${escapeHtml(i.name)} directly.</p>
  </div>
</div></body></html>`;

  const text = [
    "New VIGA project inquiry",
    "",
    `Name: ${i.name}`,
    `Email: ${i.email}`,
    `Company: ${i.company || "—"}`,
    `Project type: ${i.projectType}`,
    `Received: ${when}`,
    "",
    i.message,
  ].join("\n");

  const resend = new Resend(key);
  const { error } = await resend.emails.send(
    {
      from,
      to: [to],
      replyTo: i.email,
      subject: `New VIGA Project Inquiry — ${strip(i.name)}`,
      html,
      text,
    },
    // Resend de-duplicates on this key, so a retry of the same submission never sends a second email.
    { idempotencyKey: `viga-inquiry-${i.submissionId}` },
  );
  if (error) throw new Error(`Resend rejected the message: ${error.name} — ${error.message}`);
}
