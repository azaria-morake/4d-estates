"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Pause, Play, X } from "lucide-react";
import { ThenjiweAvatar } from "./BrandMarks";

const CHAPTERS = [
  {
    id: "01",
    tag: "01 — POINT · 0:00 – 0:10",
    title: "Speak your neighborhood into existence",
    description:
      "Forget drawing boxes on a map. Tell Thenjiwe you want a quiet cul-de-sac near an artisan bakery and she maps walkability, acoustic calm, and morning light simultaneously.",
    image: "/images/dim-point.jpg",
  },
  {
    id: "02",
    tag: "02 — SHAPE · 0:11 – 0:22",
    title: "Structure understood beyond bedroom counts",
    description:
      "Thenjiwe reads every floorplan and orientation vector—knowing immediately which homes have a south-facing bathroom, courtyard flow, or work-from-home separation.",
    image: "/images/property-oakdale.jpg",
  },
  {
    id: "03",
    tag: "03 — SPACE · 0:23 – 0:34",
    title: "See the exact room you asked for first",
    description:
      "Instead of clicking through 42 generic thumbnails, Thenjiwe surfaces the sunlit travertine bathroom or courtyard terrace you described right inside the conversation.",
    image: "/images/property-oakdale-bath.jpg",
  },
  {
    id: "04",
    tag: "04 — INTELLIGENCE · 0:35 – 0:45",
    title: "Instant, context-rich agent introductions",
    description:
      "When a home genuinely fits your life, book a viewing in one click—and agents receive a qualified buyer brief instead of another cold portal lead.",
    image: "/images/seekers-interior.jpg",
  },
];

export function WalkthroughModal({
  isOpen,
  onClose,
  onRequestAccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onRequestAccess: () => void;
}) {
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setActiveChapter(0);
    setIsPlaying(true);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const timer = setInterval(() => {
      setActiveChapter((prev) => (prev + 1) % CHAPTERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isOpen, isPlaying]);

  const chapter = CHAPTERS[activeChapter];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="walkthrough-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-[24px] border border-subtle bg-canvas shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-subtle bg-surface px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <ThenjiweAvatar size="sm" />
                <div>
                  <h2
                    id="walkthrough-title"
                    className="font-display text-[15px] font-bold text-ink"
                  >
                    The 4D Experience — 45s Product Walkthrough
                  </h2>
                  <p className="text-[12px] text-secondary">
                    How Thenjiwe translates human intent into verified property matches
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product walkthrough"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-subtle bg-canvas text-ink transition-colors hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Visual Stage */}
            <div className="relative aspect-16/9 w-full overflow-hidden bg-ink">
              <AnimatePresence mode="wait">
                <motion.img
                  key={chapter.id}
                  src={chapter.image}
                  alt={chapter.title}
                  initial={{ opacity: 0.35, scale: 1.03 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.2 }}
                  transition={{ duration: 0.55 }}
                  className="h-full w-full object-cover"
                />
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/35 to-transparent" />

              <div className="absolute bottom-5 left-5 right-5 flex flex-col gap-2 text-white sm:bottom-6 sm:left-6 sm:right-6">
                <span className="inline-flex w-fit items-center rounded-full bg-terracotta/90 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-white">
                  {chapter.tag}
                </span>
                <h3 className="font-display text-[20px] font-bold leading-tight sm:text-[24px]">
                  {chapter.title}
                </h3>
                <p className="max-w-xl text-[13.5px] leading-relaxed text-white/85 sm:text-[14.5px]">
                  {chapter.description}
                </p>
              </div>
            </div>

            {/* Controls & Chapter Selector */}
            <div className="space-y-4 bg-surface p-5 sm:px-6">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CHAPTERS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveChapter(idx);
                      setIsPlaying(false);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      idx === activeChapter
                        ? "border-terracotta bg-[#FDF8F6]"
                        : "border-subtle bg-canvas hover:bg-surface-muted"
                    }`}
                  >
                    <div className="font-mono text-[10.5px] font-semibold text-terracotta">
                      {item.id}
                    </div>
                    <div className="truncate text-[12px] font-semibold text-ink">
                      {item.title}
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-2 rounded-full border border-subtle bg-canvas px-4 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause Preview</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-ink" />
                      <span>Play Preview</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestAccess();
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-terracotta px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-terracotta-hover"
                >
                  <span>Join the Evaluation Cohort</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
