import React from "react";
import { MapPin } from "lucide-react";
import { BrokerageLogos, FloorplanThumbSvg } from "./BrandMarks";

interface DimensionCardData {
  num: string;
  name: string;
  index: string;
  question: string;
  caption: string;
  type: "point" | "shape" | "space" | "intelligence";
  highlighted?: boolean;
}

const DIMENSIONS: DimensionCardData[] = [
  {
    num: "01",
    name: "POINT",
    index: "01 — POINT",
    question: "Where is the property?",
    caption: "Location and coordinates.",
    type: "point",
  },
  {
    num: "02",
    name: "SHAPE",
    index: "02 — SHAPE",
    question: "What is its structure?",
    caption: "Layout and dimensions.",
    type: "shape",
  },
  {
    num: "03",
    name: "SPACE",
    index: "03 — SPACE",
    question: "What does it feel like?",
    caption: "Physical experience.",
    type: "space",
  },
  {
    num: "04",
    name: "INTELLIGENCE",
    index: "04 — INTELLIGENCE",
    question: "Does it fit your life?",
    caption: "Takatso understands.",
    type: "intelligence",
    highlighted: true,
  },
];

function DimensionThumbnail({
  type,
  className,
}: {
  type: DimensionCardData["type"];
  className: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[10px] border border-subtle/70 bg-surface-muted lg:rounded-[12px] ${className}`}
    >
      {type === "point" && (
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
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-terracotta text-white shadow-md ring-4 ring-terracotta/25 lg:h-7 lg:w-7">
              <MapPin className="h-3 w-3 lg:h-3.5 lg:w-3.5" />
            </span>
          </span>
        </>
      )}

      {type === "shape" && <FloorplanThumbSvg />}

      {type === "space" && (
        <img
          src="/images/dim-space.jpg"
          alt="Warm sunlit architectural living room"
          loading="lazy"
          className="h-full w-full object-cover"
        />
      )}

      {type === "intelligence" && (
        <img
          src="/images/dim-intelligence.jpg"
          alt="Glowing terracotta neural light network"
          loading="lazy"
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export function TrustAndDimensions() {
  return (
    <section id="dimensions" className="border-b border-subtle/60 bg-canvas py-9 sm:py-12">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        {/* Brokerage Trust Strip */}
        <div className="flex flex-col items-center justify-between gap-5 border-b border-subtle pb-8 lg:flex-row lg:items-center">
          <p className="w-full text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-muted lg:w-auto lg:text-left">
            TRUSTED BY AGENTS AT LEADING BROKERAGES
          </p>
          <BrokerageLogos />
        </div>

        {/* Mobile Section Title */}
        <h2 className="mt-7 mb-4 font-display text-[17px] font-extrabold uppercase tracking-[-0.01em] text-ink lg:hidden">
          THE FOUR DIMENSIONS OF HOME
        </h2>

        {/* 4-Column Dimension Cards (2x2 on < lg, 4 cols on lg+) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:mt-8 lg:grid-cols-4">
          {DIMENSIONS.map((dim) => (
            <article
              key={dim.index}
              className={`group rounded-[16px] p-3 transition-shadow sm:p-3.5 ${
                dim.highlighted
                  ? "border-[1.5px] border-terracotta bg-[#FDF8F6] shadow-[0_8px_24px_-8px_rgba(200,109,81,0.18)]"
                  : "border border-subtle bg-surface shadow-[0_4px_16px_-8px_rgba(24,24,27,0.06)] hover:shadow-[0_8px_24px_-10px_rgba(24,24,27,0.1)]"
              }`}
            >
              {/* Mobile Card Layout (< lg) */}
              <div className="flex h-full flex-col justify-between lg:hidden">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-display text-[22px] font-normal leading-none tracking-tight ${
                      dim.highlighted ? "text-terracotta" : "text-ink"
                    }`}
                  >
                    {dim.num}
                  </span>
                  <DimensionThumbnail type={dim.type} className="h-14 w-14 sm:h-16 sm:w-16" />
                </div>

                <div className="mt-3">
                  <p
                    className={`font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${
                      dim.highlighted ? "text-terracotta" : "text-secondary"
                    }`}
                  >
                    {dim.name}
                  </p>
                  <h3 className="mt-0.5 text-[13px] font-bold leading-snug text-ink sm:text-[14px]">
                    {dim.question}
                  </h3>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-secondary">
                    {dim.caption}
                  </p>
                </div>
              </div>

              {/* Desktop Card Layout (lg+) */}
              <div className="hidden lg:flex lg:items-center lg:gap-3.5">
                <DimensionThumbnail type={dim.type} className="h-[78px] w-[78px]" />
                <div className="min-w-0">
                  <p
                    className={`font-mono text-[10.5px] font-bold tracking-[0.06em] ${
                      dim.highlighted ? "text-terracotta" : "text-ink"
                    }`}
                  >
                    {dim.index}
                  </p>
                  <h3 className="mt-1 text-[14px] font-bold leading-snug text-ink">
                    {dim.question}
                  </h3>
                  <p className="mt-0.5 text-[12px] leading-snug text-secondary">
                    {dim.caption}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
