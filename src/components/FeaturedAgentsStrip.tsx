"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { FEATURED_AGENTS, type FeaturedAgent } from "@/data/featuredAgents";

function AgentCard({ agent }: { agent: FeaturedAgent }) {
  return (
    <article className="flex w-[265px] shrink-0 items-center gap-3 rounded-[16px] border border-subtle bg-surface px-3.5 py-2.5 shadow-[0_2px_10px_-4px_rgba(24,24,27,0.06)] sm:w-[285px]">
      <img
        src={agent.avatar}
        alt={agent.name}
        loading="lazy"
        className="h-11 w-11 shrink-0 rounded-full border border-subtle object-cover bg-surface-muted"
      />
      <div className="min-w-0">
        <p className="truncate text-[13.5px] font-bold leading-tight text-ink">
          {agent.name}
        </p>
        <p className="mt-0.5 truncate text-[11.5px] text-secondary">
          {agent.area}
        </p>
        <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
          {agent.specialty}
        </p>
      </div>
    </article>
  );
}

export function FeaturedAgentsStrip({
  onFeatureProfile,
}: {
  onFeatureProfile?: () => void;
}) {
  return (
    <div className="border-b border-subtle pb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          FEATURED AGENTS · PREVIEW
        </p>

        <button
          type="button"
          onClick={onFeatureProfile}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-terracotta transition-colors hover:text-terracotta-hover hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-sm"
        >
          <span>Feature your profile</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Smooth Horizontal Marquee */}
      <div
        className="featured-marquee-wrapper relative overflow-hidden"
        aria-label="Featured South African real estate agents preview"
      >
        {/* Left & Right Alabaster Edge Fades */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-canvas to-transparent sm:w-16"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-canvas to-transparent sm:w-16"
          aria-hidden="true"
        />

        <div className="featured-marquee-track">
          <div className="flex shrink-0 items-stretch gap-3.5 pr-3.5">
            {FEATURED_AGENTS.map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </div>

          <div
            className="flex shrink-0 items-stretch gap-3.5 pr-3.5"
            aria-hidden="true"
          >
            {FEATURED_AGENTS.map((agent) => (
              <AgentCard key={`dup-${agent.id}`} agent={agent} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
