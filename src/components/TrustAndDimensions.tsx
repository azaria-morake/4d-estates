import React from "react";
import { MapPin } from "lucide-react";
import { BrokerageLogos, FloorplanThumbSvg } from "./BrandMarks";

interface DimensionCardData {
  index: string;
  question: string;
  caption: string;
  type: "point" | "shape" | "space" | "intelligence";
  highlighted?: boolean;
}

const DIMENSIONS: DimensionCardData[] = [
  {
    index: "01 — POINT",
    question: "Where is the property?",
    caption: "Location and coordinates.",
    type: "point",
  },
  {
    index: "02 — SHAPE",
    question: "What is its structure?",
    caption: "Layout and dimensions.",
    type: "shape",
  },
  {
    index: "03 — SPACE",
    question: "What does it feel like?",
    caption: "Physical experience.",
    type: "space",
  },
  {
    index: "04 — INTELLIGENCE",
    question: "Does it fit your life?",
    caption: "Takatso understands.",
    type: "intelligence",
    highlighted: true,
  },
];

export function TrustAndDimensions() {
  return (
    <section id="dimensions" className="border-b border-subtle/60 bg-canvas py-10 sm:py-12">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-12">
        {/* Brokerage Trust Strip */}
        <div className="flex flex-col items-start justify-between gap-5 border-b border-subtle pb-8 lg:flex-row lg:items-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            TRUSTED BY AGENTS AT LEADING BROKERAGES
          </p>
          <BrokerageLogos />
        </div>

        {/* 4-Column Dimension Cards (2x2 on < 768px, 4 cols on lg+) */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {DIMENSIONS.map((dim) => (
            <article
              key={dim.index}
              className={`group flex flex-col gap-3 rounded-[16px] p-3 transition-shadow sm:flex-row sm:items-center sm:gap-3.5 sm:p-3.5 ${
                dim.highlighted
                  ? "border-[1.5px] border-terracotta bg-[#FDF8F6] shadow-[0_8px_24px_-8px_rgba(200,109,81,0.18)]"
                  : "border border-subtle bg-surface shadow-[0_4px_16px_-8px_rgba(24,24,27,0.06)] hover:shadow-[0_8px_24px_-10px_rgba(24,24,27,0.1)]"
              }`}
            >
              {/* Thumbnail */}
              <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-[12px] border border-subtle/70 bg-surface-muted sm:h-[78px] sm:w-[78px]">
                {dim.type === "point" && (
                  <>
                    <img
                      src="/images/dim-point.jpg"
                      alt="Aerial view of residential neighborhood"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span
                      className="absolute inset-0 flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-terracotta text-white shadow-md ring-4 ring-terracotta/25">
                        <MapPin className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  </>
                )}

                {dim.type === "shape" && <FloorplanThumbSvg />}

                {dim.type === "space" && (
                  <img
                    src="/images/dim-space.jpg"
                    alt="Warm sunlit architectural living room"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}

                {dim.type === "intelligence" && (
                  <img
                    src="/images/dim-intelligence.jpg"
                    alt="Glowing terracotta neural light network"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              {/* Text Content */}
              <div className="min-w-0">
                <p
                  className={`font-mono text-[10.5px] font-bold tracking-[0.06em] ${
                    dim.highlighted ? "text-terracotta" : "text-ink"
                  }`}
                >
                  {dim.index}
                </p>
                <h2 className="mt-1 text-[13.5px] font-bold leading-snug text-ink sm:text-[14px]">
                  {dim.question}
                </h2>
                <p className="mt-0.5 text-[12px] leading-snug text-secondary">
                  {dim.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
