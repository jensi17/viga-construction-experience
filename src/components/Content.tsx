"use client";
import type { ReactNode } from "react";
import { motion } from "motion/react";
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

const input =
  "w-full rounded-none border-0 border-b border-white/20 bg-white/[0.035] px-3 py-3 text-base text-concrete outline-none";

/**
 * The contact form has no backend right now, so it is shown read-only. Nothing is submitted and no
 * success message is ever shown. Visitors are pointed to a mailto: link instead.
 */
export function ContactForm() {
  const field = (id: string, label: string, ph: string, opts: { type?: string; optional?: boolean } = {}) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-concrete/70">
        {label}
        {opts.optional && <span className="ml-1 text-concrete/40">(optional)</span>}
      </label>
      <input id={id} name={id} type={opts.type ?? "text"} placeholder={ph} className={input} />
    </div>
  );

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-5" aria-describedby="form-status">
      <div className="rounded-none border-l-2 border-orange bg-white/[0.04] px-4 py-3.5">
        <p id="form-status" className="text-[0.95rem] leading-snug text-concrete/90">
          The contact form is currently unavailable. Please email me directly at{" "}
          <a href={MAILTO} className="whitespace-nowrap text-concrete underline decoration-orange underline-offset-4 transition-colors hover:text-orange">
            {OWNER.email}
          </a>
          .
        </p>
      </div>
      <fieldset disabled className="space-y-5 opacity-55">
        <div className="grid gap-5 sm:grid-cols-2">
          {field("name", "Name", "Your name")}
          {field("email", "Email", "you@company.com", { type: "email" })}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("company", "Company", "Company name", { optional: true })}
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
          <textarea id="message" name="message" rows={4} placeholder="What do you need to build or lift?" className={`${input} resize-none`} />
        </div>
        <button type="submit" className="btn cursor-not-allowed" aria-disabled="true">
          Form unavailable
        </button>
      </fieldset>
    </form>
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
