"use client";

import React from "react";
import { CalendarCheck, Compass, Eye, MessageSquare } from "lucide-react";
import { FeaturedAgentsStrip } from "./FeaturedAgentsStrip";
import type { CohortRole } from "@/lib/analytics";

interface JourneyStep {
  num: string;
  label: string;
  title: string;
  description: string;
  icon: "intention" | "match" | "evidence" | "appointment";
  highlighted?: boolean;
}

const BUYER_STEPS: JourneyStep[] = [
  {
    num: "01",
    label: "INTENTION",
    title: "Describe your ideal life.",
    description:
      "Tell Thenjiwe the light, rooms, and neighbourhood feel in your own words.",
    icon: "intention",
  },
  {
    num: "02",
    label: "MATCH",
    title: "Skip the listing grid.",
    description:
      "No endless directories or checkboxes. Thenjiwe filters the noise and surfaces true fits.",
    icon: "match",
  },
  {
    num: "03",
    label: "EVIDENCE",
    title: "Inspect what matters first.",
    description:
      "See the exact rooms, layout, and surrounding streets you asked about.",
    icon: "evidence",
  },
  {
    num: "04",
    label: "APPOINTMENT",
    title: "Walk in, already understood.",
    description:
      "Book a viewing in seconds. The agent arrives briefed, not chasing a cold lead.",
    icon: "appointment",
    highlighted: true,
  },
];

function StepIcon({
  icon,
  highlighted,
}: {
  icon: JourneyStep["icon"];
  highlighted?: boolean;
}) {
  const iconClass = highlighted ? "h-4.5 w-4.5 text-terracotta" : "h-4.5 w-4.5 text-ink";
  if (icon === "intention") return <MessageSquare className={iconClass} aria-hidden="true" />;
  if (icon === "match") return <Compass className={iconClass} aria-hidden="true" />;
  if (icon === "evidence") return <Eye className={iconClass} aria-hidden="true" />;
  return <CalendarCheck className={iconClass} aria-hidden="true" />;
}

export function TrustAndDimensions({
  onSelectCohortRole,
}: {
  onSelectCohortRole?: (role: CohortRole) => void;
}) {
  return (
    <section id="dimensions" className="border-b border-subtle/60 bg-canvas py-9 sm:py-12">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        {/* Horizontally Scrolling Featured Agents Strip */}
        <FeaturedAgentsStrip
          onFeatureProfile={() => onSelectCohortRole?.("realtor")}
        />

        {/* Section Header: 4-Step Buyer Journey */}
        <div className="mt-8 mb-5 max-w-[640px] sm:mt-10 sm:mb-6">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-terracotta">
            HOW IT WORKS
          </p>
          <h2 className="mt-1.5 font-display text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[26px]">
            From intention to viewing in four steps.
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-secondary sm:text-[14.5px]">
            No redundant property directories or filter grids — go straight from
            what you want to walking through the door.
          </p>
        </div>

        {/* 4-Step Journey Grid (2x2 on < lg, 4 cols on lg+) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {BUYER_STEPS.map((step) => (
            <article
              key={step.num}
              className={`flex flex-col justify-between rounded-[16px] p-4 transition-shadow sm:p-5 ${
                step.highlighted
                  ? "border-[1.5px] border-terracotta bg-[#FDF8F6] shadow-[0_8px_24px_-8px_rgba(200,109,81,0.18)]"
                  : "border border-subtle bg-surface shadow-[0_4px_16px_-8px_rgba(24,24,27,0.06)] hover:shadow-[0_8px_24px_-10px_rgba(24,24,27,0.1)]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-display text-[24px] font-normal leading-none tracking-tight sm:text-[28px] ${
                      step.highlighted ? "text-terracotta" : "text-ink"
                    }`}
                  >
                    {step.num}
                  </span>

                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${
                      step.highlighted
                        ? "border-terracotta/30 bg-white"
                        : "border-subtle bg-canvas"
                    }`}
                  >
                    <StepIcon icon={step.icon} highlighted={step.highlighted} />
                  </span>
                </div>

                <p
                  className={`mt-5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] ${
                    step.highlighted ? "text-terracotta" : "text-secondary"
                  }`}
                >
                  {step.label}
                </p>

                <h3 className="mt-1 text-[14px] font-bold leading-snug text-ink sm:text-[15.5px]">
                  {step.title}
                </h3>

                <p className="mt-1.5 text-[12px] leading-relaxed text-secondary sm:text-[13px]">
                  {step.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
