"use client";

import React from "react";
import { ArrowRight, Briefcase, Home } from "lucide-react";
import { ThenjiweChatCard } from "./ThenjiweChatCard";
import type { CohortRole } from "@/lib/analytics";

export function HeroSection({
  focusTrigger,
  onOpenCohort,
}: {
  focusTrigger: number;
  onOpenCohort: (role: CohortRole) => void;
}) {
  return (
    <section
      id="hero-demo"
      className="relative overflow-hidden border-b border-subtle bg-canvas"
    >
      {/* Full-bleed Architectural Hero Image */}
      <div className="pointer-events-none absolute inset-0">
        {/* Desktop background */}
        <img
          src="/images/hero-house.jpg"
          alt="Luxury modern South African architectural residence at warm dusk"
          className="absolute inset-0 hidden h-full w-full object-cover object-center lg:block"
        />
        {/* Mobile background */}
        <img
          src="/images/hero-house-mobile.jpg"
          alt="Sunlit modern architectural corner with limestone overhang and glass"
          className="absolute inset-0 block h-full w-full object-cover object-right-top lg:hidden"
        />
        {/* Desktop left-to-right warm alabaster gradient overlay */}
        <div
          className="absolute inset-0 hidden lg:block"
          style={{
            background:
              "linear-gradient(90deg, #F8F7F4 38%, rgba(248,247,244,0.78) 62%, rgba(248,247,244,0.15) 100%)",
          }}
        />
        {/* Mobile/tablet alabaster readability overlay */}
        <div
          className="absolute inset-0 block lg:hidden"
          style={{
            background:
              "linear-gradient(95deg, #F8F7F4 28%, rgba(248,247,244,0.92) 52%, rgba(248,247,244,0.38) 78%, rgba(248,247,244,0.08) 100%)",
          }}
        />
      </div>

      {/* Content Grid */}
      <div className="relative mx-auto max-w-[1280px] px-5 pt-7 pb-10 sm:px-6 sm:py-14 lg:px-12 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Column Copy (7 cols) */}
          <div className="lg:col-span-7 lg:pr-6">
            {/* Eyebrow */}
            <div className="mb-4 flex items-center gap-3 sm:mb-5">
              <span className="hidden h-px w-8 bg-terracotta sm:block sm:w-10" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary sm:text-[12px] sm:text-ink">
                INTRODUCING THE FOURTH DIMENSION
              </span>
              <span className="hidden h-px w-8 bg-terracotta sm:block sm:w-10" aria-hidden="true" />
            </div>

            {/* H1 Display */}
            <h1 className="font-display text-[25px] font-extrabold uppercase leading-[1.08] tracking-[-0.03em] text-ink min-[390px]:text-[27px] sm:text-[34px] lg:text-[38px] xl:text-[42px]">
              <span className="block">
                EXPERIENCE THE NEXT SHIFT IN HOME EVALUATIONS AND BUYING.
              </span>
              <span className="mt-3 block text-terracotta sm:mt-3.5">
                STOP SEARCHING. START CONVERSING.
              </span>
            </h1>

            {/* Audience Value Cards */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Card 1: For Home Buyers */}
              <div className="flex flex-col justify-between rounded-[1px] border border-subtle/90  p-4 shadow-[0_8px_24px_-12px_rgba(24,24,27,0.08)] backdrop-blur-sm sm:p-5">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-[15.5px] font-bold text-ink">
                    {/* <Home className="h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" /> */}
                    <span>For Home Buyers</span>
                  </h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-secondary">
                    Skip the endless filters and property grids. Just tell
                    Thenjiwe, our AI agent, what you’re looking for in your own
                    words—she’ll match the right homes, show the rooms you care
                    about first, and book your viewing in seconds.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenCohort("home_seeker")}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-terracotta px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 sm:w-fit"
                >
                  <span>Get Early Access</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Card 2: For Realtors & Agents */}
              <div className="flex flex-col justify-between rounded-[1px] border border-subtle/90 p-4 shadow-[0_8px_24px_-12px_rgba(24,24,27,0.08)] backdrop-blur-sm sm:p-5">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-[15.5px] font-bold text-ink">
                    {/* <Briefcase className="h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" /> */}
                    <span>For Realtors &amp; Agents</span>
                  </h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-secondary">
                    Trade cold lead chasing for ready-to-view buyers. Submit
                    your property artifacts once, and let Thenjiwe match your
                    listings with high-intent buyers—delivering briefed viewing
                    appointments straight to your calendar. Focus on closing,
                    not chasing.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenCohort("realtor")}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-terracotta px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 sm:w-fit"
                >
                  <span>Get Early Access</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Thenjiwe Card (5 cols) */}
          <div id="thenjiwe-card" className="lg:col-span-5">
            <div className="mb-2.5 flex items-center">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/80 bg-[#FAF9F7]/92 px-3.5 py-1.5 shadow-xs backdrop-blur-md">
                <span className="h-px w-4 bg-terracotta" aria-hidden="true" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-terracotta">
                  Try Our AI
                </span>
                <span className="h-3 w-px bg-subtle" aria-hidden="true" />
                <span className="text-[11.5px] font-medium text-ink">
                  Describe your ideal home below
                </span>
              </div>
            </div>
            <ThenjiweChatCard
              focusTrigger={focusTrigger}
              onOpenCohort={onOpenCohort}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
