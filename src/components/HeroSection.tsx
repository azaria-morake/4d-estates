"use client";

import React from "react";
import { ArrowRight, Play } from "lucide-react";
import { TakatsoChatCard } from "./TakatsoChatCard";
import type { CohortRole } from "@/lib/analytics";

export function HeroSection({
  focusTrigger,
  onStartConversation,
  onWatchExperience,
  onOpenCohort,
}: {
  focusTrigger: number;
  onStartConversation: () => void;
  onWatchExperience: () => void;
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
            <h1 className="font-display text-[28px] font-extrabold uppercase leading-[1.06] tracking-[-0.03em] text-ink min-[390px]:text-[30px] sm:text-[44px] lg:text-[48px] xl:text-[52px]">
              <span className="block">THE FIRST THREE</span>
              <span className="block">DIMENSIONS SHOW</span>
              <span className="block">YOU THE HOUSE.</span>
              <span className="mt-3.5 block sm:mt-4">THE FOURTH DIMENSION</span>
              <span className="block">MAKES IT YOURS.</span>
            </h1>

            {/* Lead Subhead */}
            <p className="mt-5 text-[16.5px] font-bold leading-snug text-ink sm:mt-6 sm:text-[18px]">
              Tell Takatso what you want. She’ll bring the home to you.
            </p>

            {/* Body Copy */}
            <p className="mt-3 max-w-[540px] text-[14.5px] leading-relaxed text-ink/85 sm:text-[16px]">
              Stop scrolling. Describe the life, the light, and the neighborhood
              you’re looking for in your own words. Takatso scans every property
              asset, pulls the exact rooms you asked to see, and books viewings
              in seconds.
            </p>

            {/* CTA Group */}
            <div className="mt-6 flex flex-col items-start gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
              <button
                type="button"
                onClick={onStartConversation}
                className="inline-flex items-center gap-2.5 rounded-[10px] bg-terracotta px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:px-6 sm:py-3.5 sm:text-[14.5px]"
              >
                <span>Start a Conversation</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onWatchExperience}
                className="inline-flex items-center gap-2.5 rounded-[10px] border border-[#D4D4D8] bg-surface px-5 py-2.5 text-[13.5px] font-semibold text-ink shadow-2xs transition-colors hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:py-3.5 sm:text-[14.5px]"
              >
                <Play className="h-3.5 w-3.5 fill-ink text-ink" aria-hidden="true" />
                <span>Watch the Experience</span>
              </button>
            </div>
          </div>

          {/* Right Column: Interactive Takatso Card (5 cols) */}
          <div id="takatso-card" className="lg:col-span-5">
            <TakatsoChatCard
              focusTrigger={focusTrigger}
              onOpenCohort={onOpenCohort}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
