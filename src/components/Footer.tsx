"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { LogoLockup, SocialIcons, SouthAfricaFlag } from "./BrandMarks";

type PolicyTopic = "Privacy Policy" | "Terms of Service" | "POPIA Compliance" | "Contact";

const POLICY_DETAILS: Record<PolicyTopic, string> = {
  "Privacy Policy":
    "4D Estates collects only the details you provide in the evaluation cohort form to coordinate early access invites and property intelligence previews. We never sell or broker personal data.",
  "Terms of Service":
    "4D Estates MVP Evaluation Release is provided for early-access demonstration and cohort onboarding across South African residential markets.",
  "POPIA Compliance":
    "All personal information is processed strictly in accordance with the Protection of Personal Information Act (POPIA) of South Africa, with explicit consent and encrypted storage.",
  Contact:
    "Reach the 4D Estates & Thenjiwe team at hello@4destates.co.za for brokerage partnerships, evaluation cohort inquiries, or data access requests.",
};

export function Footer() {
  const [activeTopic, setActiveTopic] = useState<PolicyTopic | null>(null);

  return (
    <footer id="footer" className="border-t border-subtle bg-canvas py-8">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center lg:gap-4">
          {/* 1. Logo Lockup */}
          <a
            href="/#hero-demo"
            className="inline-flex shrink-0 items-center text-ink"
            aria-label="4D Estates back to top"
          >
            <LogoLockup className="h-6 w-auto sm:h-7" />
          </a>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 2. Tagline */}
          <p className="max-w-[260px] text-[12px] leading-snug text-secondary lg:max-w-[240px] lg:text-[11.5px]">
            The first three dimensions show you the house. The fourth dimension
            makes it yours.
          </p>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 3. Legal & Portal Links */}
          <nav
            className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[11px] font-medium text-ink sm:gap-x-3 sm:text-[12px]"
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
            <span className="text-subtle" aria-hidden="true">
              |
            </span>
            <a
              href="/buyer/login"
              className="font-semibold text-ink transition-colors hover:text-terracotta focus:outline-none focus-visible:underline"
            >
              Buyer Portal
            </a>
            <span className="text-subtle" aria-hidden="true">
              |
            </span>
            <a
              href="/realtor/login"
              className="font-semibold text-terracotta transition-colors hover:text-terracotta-hover focus:outline-none focus-visible:underline"
            >
              Realtor Portal
            </a>
          </nav>

          <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

          {/* 4 & 5. Social Icons + Localization Badge */}
          <div className="flex w-full items-center justify-between gap-3 pt-1 lg:w-auto lg:justify-end lg:gap-4 lg:pt-0">
            <SocialIcons className="gap-3.5" />

            <div className="hidden h-7 w-px bg-subtle lg:block" aria-hidden="true" />

            <div className="flex items-center gap-2.5 rounded-xl border border-subtle bg-surface px-3 py-1.5 lg:flex-row-reverse lg:gap-3 lg:border-0 lg:bg-transparent lg:p-0">
              <SouthAfricaFlag className="h-4 w-6 shrink-0" />
              <span className="text-left text-[10.5px] leading-tight text-secondary sm:text-[11.5px] lg:text-right">
                Built for a smarter,
                <br />
                safer South Africa.
              </span>
            </div>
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
