"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { LogoLockup, SouthAfricaFlag } from "./BrandMarks";

type PolicyTopic = "Privacy Policy" | "Terms of Service" | "POPIA Compliance" | "Contact";

const POLICY_DETAILS: Record<PolicyTopic, string> = {
  "Privacy Policy":
    "4D Estates collects only the details you provide in the evaluation cohort form to coordinate early access invites and property intelligence previews. We never sell or broker personal data.",
  "Terms of Service":
    "4D Estates MVP Evaluation Release is provided for early-access demonstration and cohort onboarding across South African residential markets.",
  "POPIA Compliance":
    "All personal information is processed strictly in accordance with the Protection of Personal Information Act (POPIA) of South Africa, with explicit consent and encrypted storage.",
  Contact:
    "Reach the 4D Estates & Takatso team at hello@4destates.co.za for brokerage partnerships, evaluation cohort inquiries, or data access requests.",
};

export function Footer() {
  const [activeTopic, setActiveTopic] = useState<PolicyTopic | null>(null);

  return (
    <footer id="footer" className="border-t border-subtle bg-canvas py-8">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-12">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center lg:gap-4">
          {/* 1. Logo Lockup */}
          <a
            href="#hero-demo"
            className="inline-flex shrink-0 items-center text-ink"
            aria-label="4D Estates back to top"
          >
            <LogoLockup className="h-7 w-auto" />
          </a>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 2. Tagline */}
          <p className="max-w-[240px] text-[11.5px] leading-snug text-secondary">
            The first three dimensions show you the house. The fourth dimension
            makes it yours.
          </p>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 3. Legal Links */}
          <nav
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] font-medium text-ink"
            aria-label="Legal and compliance"
          >
            {(
              [
                "Privacy Policy",
                "Terms of Service",
                "POPIA Compliance",
                "Contact",
              ] as PolicyTopic[]
            ).map((topic, index, arr) => (
              <React.Fragment key={topic}>
                <button
                  type="button"
                  onClick={() => setActiveTopic(topic)}
                  className="transition-colors hover:text-terracotta focus:outline-none focus-visible:underline"
                >
                  {topic}
                </button>
                {index < arr.length - 1 && (
                  <span className="text-subtle" aria-hidden="true">
                    |
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 4. Social Icons */}
          <div className="flex items-center gap-3.5 text-ink" aria-label="Social media">
            {/* X */}
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="4D Estates on X"
              className="opacity-80 transition-opacity hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>

            {/* YouTube */}
            <a
              href="https://youtube.com"
              target="_blank"
              rel="noreferrer"
              aria-label="4D Estates on YouTube"
              className="opacity-80 transition-opacity hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 fill-current" aria-hidden="true">
                <path d="M21.582 6.186a2.506 2.506 0 0 0-1.768-1.768C18.254 4 12 4 12 4s-6.254 0-7.814.418A2.506 2.506 0 0 0 2.418 6.186C2 7.746 2 12 2 12s0 4.254.418 5.814a2.506 2.506 0 0 0 1.768 1.768C5.746 20 12 20 12 20s6.254 0 7.814-.418a2.506 2.506 0 0 0 1.768-1.768C22 16.254 22 12 22 12s0-4.254-.418-5.814zM10 15.464V8.536L16 12l-6 3.464z" />
              </svg>
            </a>

            {/* LinkedIn */}
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              aria-label="4D Estates on LinkedIn"
              className="opacity-80 transition-opacity hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
              </svg>
            </a>

            {/* Instagram */}
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="4D Estates on Instagram"
              className="opacity-80 transition-opacity hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
              </svg>
            </a>
          </div>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 5. Localization Badge */}
          <div className="flex items-center gap-3">
            <span className="text-left text-[11.5px] leading-tight text-secondary lg:text-right">
              Built for a smarter,
              <br />
              safer South Africa.
            </span>
            <SouthAfricaFlag className="h-4 w-6 shrink-0" />
          </div>
        </div>
      </div>

      {/* Lightweight Policy / Contact Info Modal */}
      {activeTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
          onClick={() => setActiveTopic(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="policy-modal-title" className="font-display text-[17px] font-bold text-ink">
                {activeTopic}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTopic(null)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-[14px] leading-relaxed text-secondary">
              {POLICY_DETAILS[activeTopic]}
            </p>
          </div>
        </div>
      )}
    </footer>
  );
}
