"use client";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ABOUT, CONTACT, GMAIL, MAILTO, OWNER } from "@/lib/content";

const rise = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-8% 0px" },
  transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const },
};

const H2 = "font-display text-[clamp(2rem,4vw,4rem)] leading-[0.95]";
const BODY = "text-[clamp(0.95rem,1.2vw,1.15rem)] leading-relaxed";

/** Gmail compose link (new tab) — the reliable contact route. */
function GmailLink({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <a href={GMAIL} target="_blank" rel="noopener noreferrer" className={className} aria-label={`Email ${OWNER.email} (opens Gmail compose in a new tab)`}>
      {children}
    </a>
  );
}

export function About() {
  return (
    <section id="about" className="relative bg-ink px-5 py-20 text-concrete md:px-12 md:py-28">
      <div className="mx-auto grid max-w-[1400px] gap-10 md:grid-cols-[1.4fr_1fr] md:gap-20">
        <motion.h2 {...rise} className={H2}>{ABOUT.heading}</motion.h2>
        <motion.p {...rise} className={`max-w-md text-concrete/80 ${BODY}`}>{ABOUT.body}</motion.p>
      </div>
    </section>
  );
}

type Field = "name" | "email" | "message";
type Errors = Partial<Record<Field, string>>;

function check(f: Field, v: string): string | undefined {
  const t = v.trim();
  if (f === "name" && t.length < 2) return "Please enter your name.";
  if (f === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) return "Enter a valid email address.";
  if (f === "message" && t.length < 10) return "A few more words, please (at least 10 characters).";
  return undefined;
}

const input =
  "w-full rounded-none border-0 border-b border-white/20 bg-white/[0.035] px-3 py-3 text-base text-concrete outline-none transition-[border-color,background-color] duration-300 placeholder:text-concrete/35 hover:bg-white/[0.05] focus:border-orange focus:bg-white/[0.06]";

export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [note, setNote] = useState<ReactNode>("");
  const sending = useRef(false);
  const submissionId = useRef<string | null>(null);

  // Read the value synchronously: React nulls currentTarget once the handler returns,
  // so it must never be touched inside a deferred state updater.
  const blur = (f: Field) => (e: { currentTarget: { value: string } | null }) => {
    const value = e.currentTarget?.value ?? "";
    setErrors((p) => ({ ...p, [f]: check(f, value) }));
  };
  const live = (f: Field) => (e: { currentTarget: { value: string } | null }) => {
    const value = e.currentTarget?.value ?? "";
    if (errors[f]) setErrors((p) => ({ ...p, [f]: check(f, value) }));
  };

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (sending.current) return; // block double submits before state has re-rendered
    const form = ev.currentTarget;
    const data = new FormData(form);
    const v = (k: string) => String(data.get(k) ?? "");
    const e: Errors = {};
    (["name", "email", "message"] as Field[]).forEach((k) => {
      const m = check(k, v(k));
      if (m) e[k] = m;
    });
    setErrors(e);
    if (Object.keys(e).length) {
      (form.querySelector(`[name="${Object.keys(e)[0]}"]`) as HTMLElement | null)?.focus();
      return;
    }

    sending.current = true;
    setState("sending");
    setNote("");
    // One id per attempt-set: a retry after a failure reuses it, so the server never stores a duplicate.
    submissionId.current ??= crypto.randomUUID();
    const direct = (
      <GmailLink className="underline decoration-orange underline-offset-4">{OWNER.email}</GmailLink>
    );
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submissionId.current,
          name: v("name"),
          email: v("email"),
          company: v("company"),
          projectType: v("type"),
          message: v("message"),
          website: v("website"),
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; notified?: boolean; message?: string; fields?: Errors };
      if (res.ok && out.ok) {
        form.reset();
        setErrors({});
        submissionId.current = null;
        if (out.notified) {
          setState("done");
          setNote("Thank you — your message has been sent. I'll reply by email soon.");
        } else {
          setState("done");
          setNote(<>Your message was saved, but the email alert failed. To be safe, also write to {direct}.</>);
        }
      } else if (res.status === 400 && out.fields) {
        setState("error");
        setErrors({ name: out.fields.name, email: out.fields.email, message: out.fields.message });
        setNote(out.message ?? "Please check the highlighted fields.");
      } else if (res.status === 429) {
        setState("error");
        setNote(<>Too many messages in a short time. Please try again later, or email {direct}.</>);
      } else {
        throw new Error(String(res.status));
      }
    } catch {
      setState("error");
      setNote(<>Your message was not sent — what you typed is still here. Try again, or email {direct}.</>);
    } finally {
      sending.current = false;
    }
  }

  const row = (id: Field | "company", label: string, opts: { type?: string; ph: string; ac: string; optional?: boolean }) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-concrete/70">
        {label}
        {opts.optional && <span className="ml-1 text-concrete/40">(optional)</span>}
      </label>
      <input
        id={id}
        name={id}
        type={opts.type ?? "text"}
        placeholder={opts.ph}
        autoComplete={opts.ac}
        className={input}
        aria-invalid={id !== "company" && !!errors[id]}
        aria-describedby={id !== "company" && errors[id] ? `${id}-err` : undefined}
        onBlur={id !== "company" ? blur(id) : undefined}
        onChange={id !== "company" ? live(id) : undefined}
      />
      {id !== "company" && <FieldError id={`${id}-err`} msg={errors[id]} />}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-describedby="form-status">
      {/* honeypot: hidden from people, bots fill it in */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <div className="grid gap-5 sm:grid-cols-2">
        {row("name", "Name", { ph: "Your name", ac: "name" })}
        {row("email", "Email", { type: "email", ph: "you@company.com", ac: "email" })}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {row("company", "Company", { ph: "Company name", ac: "organization", optional: true })}
        <div>
          <label htmlFor="type" className="mb-1.5 block text-sm text-concrete/70">Project type</label>
          <select id="type" name="type" className={`${input} appearance-none`} defaultValue="Steel structures">
            {["Steel structures", "Concrete", "Civil engineering", "Heavy lifting", "Something else"].map((t) => (
              <option key={t} className="bg-ink" value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm text-concrete/70">Message</label>
        <textarea
          id="message"
          name="message"
          rows={4}
          placeholder="What do you need to build or lift?"
          className={`${input} resize-none`}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? "message-err" : undefined}
          onBlur={blur("message")}
          onChange={live("message")}
        />
        <FieldError id="message-err" msg={errors.message} />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
        <motion.button type="submit" className="btn group" whileTap={{ scale: 0.98 }} disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Send message"} <span aria-hidden>↗</span>
        </motion.button>
        <p id="form-status" role="status" aria-live="polite" className={`max-w-sm text-sm leading-snug ${state === "error" ? "text-red-300" : "text-concrete/75"}`}>
          {note}
        </p>
      </div>
    </form>
  );
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.p id={id} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-sm text-orange">
          {msg}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

export function Contact() {
  return (
    <section id="contact" className="relative overflow-hidden bg-ink px-5 py-20 text-concrete md:px-12 md:py-28">
      <div className="mx-auto grid max-w-[1400px] gap-14 md:grid-cols-[1fr_1.05fr] md:gap-24">
        <div>
          <motion.h2 {...rise} className="font-display text-[clamp(2.25rem,5vw,4.75rem)] leading-[0.92]">
            HAVE A PROJECT <span className="text-orange">IN MIND?</span>
          </motion.h2>
          <motion.p {...rise} className={`mt-5 max-w-sm text-concrete/80 ${BODY}`}>{CONTACT.support}</motion.p>
          <motion.div {...rise} className="mt-10 space-y-5 border-t border-white/10 pt-7">
            <div>
              <p className="text-sm text-concrete/55">Name</p>
              <p className="mt-1 text-lg">{OWNER.name}</p>
            </div>
            <div>
              <p className="text-sm text-concrete/55">Email</p>
              <GmailLink className="mt-1 inline-block break-all text-lg underline decoration-white/25 underline-offset-[6px] transition-colors hover:text-orange hover:decoration-orange">
                {OWNER.email}
              </GmailLink>
              <p className="mt-2 text-sm text-concrete/55">
                Opens Gmail in a new tab ·{" "}
                <a href={MAILTO} className="underline decoration-white/25 underline-offset-4 hover:text-orange">
                  use your mail app instead
                </a>
              </p>
            </div>
          </motion.div>
        </div>
        <motion.div {...rise}>
          <ContactForm />
        </motion.div>
      </div>
      <p className="mx-auto mt-16 max-w-[1400px] border-t border-white/10 pt-5 text-sm text-concrete/45">
        VIGA Construction Group is an independent creative concept, not a real company.
      </p>
    </section>
  );
}

/** Personal creative-development footer — deliberately quieter than the VIGA brand above it. */
export function CreatorFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0b0c0d] px-5 py-14 text-concrete md:px-12 md:py-16">
      <div className="mx-auto grid max-w-[1400px] gap-10 md:grid-cols-[1.2fr_1fr] md:items-end">
        <div>
          <p className="text-sm tracking-[0.18em] text-concrete/50">LIKE WHAT YOU SEE?</p>
          <p className="mt-4 max-w-md text-[clamp(1.05rem,1.6vw,1.35rem)] leading-snug text-concrete/85">
            Looking for a distinctive digital experience for your brand? Let&apos;s create something exceptional.
          </p>
          <GmailLink className="btn mt-6 !border-white/25 !py-3.5 !text-[11px] hover:!border-orange">
            LET&apos;S BUILD SOMETHING <span aria-hidden>↗</span>
          </GmailLink>
        </div>
        <div className="md:text-right">
          <p className="text-sm text-concrete/55">Have a website project in mind? Get in touch.</p>
          <GmailLink className="mt-1.5 inline-block text-base underline decoration-white/25 underline-offset-[6px] transition-colors hover:text-orange hover:decoration-orange">
            {OWNER.email}
          </GmailLink>
        </div>
      </div>
      <p className="mx-auto mt-12 max-w-[1400px] text-[11px] tracking-[0.2em] text-concrete/35">DESIGNED &amp; DEVELOPED BY {OWNER.name.toUpperCase()}</p>
    </footer>
  );
}
