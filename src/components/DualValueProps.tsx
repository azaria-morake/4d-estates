"use client";

import React from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { TakatsoAvatar } from "./BrandMarks";
import type { CohortRole } from "@/lib/analytics";

export function DualValueProps({
  onSelectCohortRole,
}: {
  onSelectCohortRole: (role: CohortRole) => void;
}) {
  return (
    <section className="bg-canvas py-10 sm:py-12">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left Card: For Home Seekers */}
          <article
            id="buyers"
            className="flex flex-col justify-between gap-6 rounded-[24px] border border-subtle bg-surface p-6 shadow-[0_12px_32px_-16px_rgba(24,24,27,0.08)] sm:flex-row sm:items-stretch sm:p-7"
          >
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                  <Plus className="h-3 w-3 text-secondary" aria-hidden="true" />
                  <span>FOR HOME SEEKERS</span>
                </span>

                <h2 className="mt-4 font-display text-[26px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[28px]">
                  Discovery, Without the Grid
                </h2>

                <p className="mt-3 text-[14.5px] leading-relaxed text-secondary">
                  Describe your ideal home. Takatso finds it, with exactly the
                  features you care about.
                </p>

                <ul className="mt-5 space-y-2.5 text-[14px] font-medium text-ink">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>Tell us what you want</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>See the right homes first</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>Book a viewing instantly</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onSelectCohortRole("home_seeker")}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-terracotta bg-surface px-5 py-2.5 text-[13.5px] font-semibold text-ink transition-colors hover:bg-[#FDF8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                >
                  <span>Start Searching</span>
                  <ArrowRight className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right Visual */}
            <div className="relative h-64 w-full shrink-0 overflow-hidden rounded-[18px] bg-surface-muted sm:h-auto sm:w-[46%]">
              <img
                src="/images/seekers-interior.jpg"
                alt="Sunlit modern South African living room overlooking city and mountains"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2.5 rounded-2xl border border-white/75 bg-white/92 px-3 py-2.5 shadow-lg backdrop-blur-md">
                <TakatsoAvatar size="sm" />
                <span className="text-[12.5px] font-semibold leading-tight text-ink">
                  A home that fits your life.
                </span>
              </div>
            </div>
          </article>

          {/* Right Card: For Realtors */}
          <article
            id="realtors"
            className="flex flex-col justify-between gap-6 rounded-[24px] border border-subtle bg-surface p-6 shadow-[0_12px_32px_-16px_rgba(24,24,27,0.08)] sm:flex-row sm:items-stretch sm:p-7"
          >
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink">
                  <Plus className="h-3 w-3 text-secondary" aria-hidden="true" />
                  <span>FOR REALTORS</span>
                </span>

                <h2 className="mt-4 font-display text-[26px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[28px]">
                  Receive Introductions, not Cold Leads.
                </h2>

                <p className="mt-3 text-[14.5px] leading-relaxed text-secondary">
                  Submit your Property Artifacts. When a buyer’s desire matches
                  your property, Takatso brings them straight to your calendar.
                </p>

                <ul className="mt-5 space-y-2.5 text-[14px] font-medium text-ink">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>Qualified introductions</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>Context-rich buyer intent</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
                    <span>More viewings, less admin</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onSelectCohortRole("realtor")}
                  className="inline-flex items-center gap-2 rounded-[10px] border border-terracotta bg-surface px-5 py-2.5 text-[13.5px] font-semibold text-ink transition-colors hover:bg-[#FDF8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                >
                  <span>Partner with 4D Estates</span>
                  <ArrowRight className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right Visual */}
            <div className="relative h-64 w-full shrink-0 overflow-hidden rounded-[18px] bg-surface-muted sm:h-auto sm:w-[46%]">
              <img
                src="/images/realtor-laptop.jpg"
                alt="Real estate agent reviewing buyer introductions on laptop"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              {/* Floating Realtor UI Card */}
              <div className="absolute bottom-3 left-3 right-3 rounded-2xl border border-white/80 bg-white/94 p-3 shadow-lg backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <TakatsoAvatar size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-bold text-ink">
                      3 New Introductions
                    </p>
                    <p className="text-[11px] font-medium text-sage">
                      96%–98% verified buyer intent
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
