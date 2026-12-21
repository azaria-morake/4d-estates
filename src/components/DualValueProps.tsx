"use client";

import React from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { ThenjiweAvatar } from "./BrandMarks";
import type { CohortRole } from "@/lib/analytics";

export function DualValueProps({
  onSelectCohortRole,
}: {
  onSelectCohortRole: (role: CohortRole) => void;
}) {
  return (
    <section className="bg-canvas py-8 sm:py-12">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-2">
          {/* Left Card: For Home Seekers */}
          <article
            id="buyers"
            className="grid grid-cols-12 items-stretch gap-0 overflow-hidden rounded-[1px] border border-subtle bg-surface p-0 shadow-[0_12px_32px_-16px_rgba(24,24,27,0.08)] sm:gap-6 sm:p-7"
          >
            <div className="col-span-7 flex min-w-0 flex-col justify-between p-4 pr-3 sm:col-span-6 sm:p-0">
              <div>
                <span className="inline-flex w-fit items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.07em] text-ink sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[11px] sm:tracking-[0.08em]">
                  <Plus className="hidden h-3 w-3 text-secondary sm:inline" aria-hidden="true" />
                  <span>FOR HOME SEEKERS</span>
                </span>

                <h2 className="mt-3 font-display text-[17px] font-extrabold leading-[1.14] tracking-[-0.02em] text-ink sm:mt-4 sm:text-[26px] lg:text-[28px]">
                  Discovery, Without the Grid
                </h2>

                <p className="mt-2 text-[12px] leading-snug text-secondary sm:mt-3 sm:text-[14.5px] sm:leading-relaxed">
                  Describe your ideal home. Thenjiwe finds it, with exactly the
                  features you care about.
                </p>

                <ul className="mt-3.5 space-y-1.5 text-[11.5px] font-medium text-ink sm:mt-5 sm:space-y-2.5 sm:text-[14px]">
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>Tell us what you want</span>
                  </li>
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>See the right homes first</span>
                  </li>
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>Book a viewing instantly</span>
                  </li>
                </ul>
              </div>

              <div className="mt-4 sm:mt-6">
                <button
                  type="button"
                  onClick={() => onSelectCohortRole("home_seeker")}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-terracotta bg-surface px-3 py-2 text-[11.5px] font-semibold text-ink transition-colors hover:bg-[#FDF8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:gap-2 sm:px-5 sm:py-2.5 sm:text-[13.5px]"
                >
                  <span>Start Searching</span>
                  <ArrowRight className="h-3 w-3 text-terracotta sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right Visual */}
            <div className="relative col-span-5 min-h-[215px] overflow-hidden rounded-none bg-surface-muted sm:col-span-6 sm:min-h-[270px] sm:rounded-[1px]">
              <img
                src="/images/seekers-interior.jpg"
                alt="Sunlit modern South African living room overlooking city and mountains"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <div className="absolute bottom-2  rounded-xl left-2 right-2 flex items-center gap-2 border-white/75 bg-white/92 px-2.5 py-1.5 shadow-lg backdrop-blur-md sm:bottom-3 sm:left-3 sm:right-3 sm:gap-2.5 sm:rounded-2xl sm:px-3 sm:py-2.5">
                <ThenjiweAvatar size="sm" className="hidden sm:inline-flex" />
                <span className="text-[10.5px]  font-semibold leading-tight text-ink sm:text-[12.5px]">
                  A home that fits your life.
                </span>
              </div>
            </div>
          </article>

          {/* Right Card: For Realtors */}
          <article
            id="realtors"
            className="grid grid-cols-12 items-stretch gap-0 overflow-hidden rounded-[1px] border border-subtle bg-surface p-0 shadow-[0_12px_32px_-16px_rgba(24,24,27,0.08)] sm:gap-6 sm:p-7"
          >
            <div className="col-span-7 flex min-w-0 flex-col justify-between p-4 pr-3 sm:col-span-6 sm:p-0">
              <div>
                <span className="inline-flex w-fit items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.07em] text-ink sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[11px] sm:tracking-[0.08em]">
                  <Plus className="hidden h-3 w-3 text-secondary sm:inline" aria-hidden="true" />
                  <span>FOR REALTORS</span>
                </span>

                <h2 className="mt-3 font-display text-[17px] font-extrabold leading-[1.14] tracking-[-0.02em] text-ink sm:mt-4 sm:text-[26px] lg:text-[28px]">
                  Receive Introductions, not Cold Leads.
                </h2>

                <p className="mt-2 text-[12px] leading-snug text-secondary sm:mt-3 sm:text-[14.5px] sm:leading-relaxed">
                  Submit your Property Artifacts. When a buyer’s desire matches
                  your property, Thenjiwe brings them straight to your calendar.
                </p>

                <ul className="mt-3.5 space-y-1.5 text-[11.5px] font-medium text-ink sm:mt-5 sm:space-y-2.5 sm:text-[14px]">
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>Qualified introductions</span>
                  </li>
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>Context-rich buyer intent</span>
                  </li>
                  <li className="flex items-start gap-1.5 sm:items-center sm:gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage sm:mt-0 sm:h-4 sm:w-4" aria-hidden="true" />
                    <span>More viewings, less admin</span>
                  </li>
                </ul>
              </div>

              <div className="mt-4 sm:mt-6">
                <button
                  type="button"
                  onClick={() => onSelectCohortRole("realtor")}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-terracotta bg-surface px-2.5 py-2 text-[10.5px] font-semibold text-ink transition-colors hover:bg-[#FDF8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:gap-2 sm:px-5 sm:py-2.5 sm:text-[13.5px]"
                >
                  <span>Partner with 4D Estates</span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-terracotta sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right Visual */}
            <div className="relative col-span-5 min-h-[215px] overflow-hidden rounded-none bg-surface-muted sm:col-span-6 sm:min-h-[270px] sm:rounded-[1px]">
              <img
                src="https://images.unsplash.com/photo-1793586895308-41416d626264?q=80&w=870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"
                alt="Real estate agent reviewing buyer introductions on laptop"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              {/* Floating Realtor UI Card */}
              <div className="absolute bottom-2 left-2 right-2 rounded-xl border border-white/80 bg-white/94 px-2.5 py-2 shadow-lg backdrop-blur-md sm:bottom-3 sm:left-3 sm:right-3 sm:rounded-2xl sm:p-3">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <ThenjiweAvatar size="sm" className="hidden sm:inline-flex" />
                  <div className="min-w-0">
                    <p className="truncate text-[10.5px] font-bold text-ink sm:text-[12.5px]">
                      3 New Introductions
                    </p>
                    <p className="truncate text-[9.5px] font-medium text-sage sm:text-[11px]">
                      96%–98% verified intent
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
