/** Server-side validation + normalisation for contact inquiries. No dependencies. */

export const PROJECT_TYPES = ["Steel structures", "Concrete", "Civil engineering", "Heavy lifting", "Something else"] as const;

export const LIMITS = { name: 100, email: 254, company: 120, message: 5000, minMessage: 10 } as const;

export type InquiryInput = {
  submissionId: string;
  name: string;
  email: string;
  company: string;
  projectType: (typeof PROJECT_TYPES)[number];
  message: string;
};

export type FieldErrors = Partial<Record<"name" | "email" | "company" | "projectType" | "message" | "submissionId", string>>;

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// control characters except \n and \t
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Single-line fields: strip control chars, collapse all whitespace. */
const line = (v: unknown) => (typeof v === "string" ? v.replace(CONTROL_RE, "").replace(/\s+/g, " ").trim() : "");
/** Message: keep line breaks, collapse runs of spaces and 3+ blank lines. */
const block = (v: unknown) =>
  typeof v === "string"
    ? v
        .replace(/\r\n?/g, "\n")
        .replace(CONTROL_RE, "")
        .replace(/[^\S\n]+/g, " ")
        .replace(/ ?\n ?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";

export function validateInquiry(body: unknown): { ok: true; value: InquiryInput } | { ok: false; errors: FieldErrors } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const name = line(b.name);
  const email = line(b.email).toLowerCase();
  const company = line(b.company);
  const projectType = line(b.projectType);
  const message = block(b.message);
  const submissionId = line(b.submissionId);

  if (!name) errors.name = "Please enter your name.";
  else if (name.length > LIMITS.name) errors.name = `Name must be ${LIMITS.name} characters or fewer.`;

  if (!email) errors.email = "Please enter your email address.";
  else if (email.length > LIMITS.email || !EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";

  if (company.length > LIMITS.company) errors.company = `Company must be ${LIMITS.company} characters or fewer.`;

  if (!projectType) errors.projectType = "Please choose a project type.";
  else if (!(PROJECT_TYPES as readonly string[]).includes(projectType)) errors.projectType = "Unknown project type.";

  if (!message) errors.message = "Please describe your project.";
  else if (message.length < LIMITS.minMessage) errors.message = `A few more words, please (at least ${LIMITS.minMessage} characters).`;
  else if (message.length > LIMITS.message) errors.message = `Message must be ${LIMITS.message} characters or fewer.`;

  if (!UUID_RE.test(submissionId)) errors.submissionId = "Missing or malformed submission id.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { submissionId, name, email, company, projectType: projectType as InquiryInput["projectType"], message } };
}

/** Escape text for safe interpolation into HTML email bodies. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
