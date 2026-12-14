"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Bath,
  BedDouble,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  MapPin,
  Maximize2,
  Send,
  Sparkles,
  Trees,
  User,
  Volume2,
} from "lucide-react";
import { TakatsoAvatar } from "./BrandMarks";
import { trackEvent, type CohortRole } from "@/lib/analytics";

interface PropertyMatch {
  id: string;
  location: string;
  price: string;
  beds: number;
  baths: number;
  areaSqm: number;
  matchScore: number;
  tags: string;
  primaryImage: string;
  primaryImageAlt: string;
  roomImage?: string;
  roomLabel?: string;
  roomAlt?: string;
  replyText: string;
}

const PROPERTIES: PropertyMatch[] = [
  {
    id: "oakdale-jhb",
    location: "Oakdale, Johannesburg",
    price: "R2,400,000",
    beds: 2,
    baths: 2,
    areaSqm: 112,
    matchScore: 98,
    tags: "South-facing bathroom · Walk to bakery",
    primaryImage: "/images/property-oakdale.jpg",
    primaryImageAlt: "Modern two-bedroom home in Oakdale, Johannesburg at twilight",
    roomImage: "/images/property-oakdale-bath.jpg",
    roomLabel: "South-facing bath",
    roomAlt: "Sunlit south-facing travertine bathroom in Oakdale home",
    replyText:
      "I found a perfect match for you. A modern two-bedroom home in Oakdale, with a south-facing bathroom and a bakery just a short walk away.",
  },
  {
    id: "parkhurst-jhb",
    location: "Parkhurst, Johannesburg",
    price: "R2,650,000",
    beds: 2,
    baths: 2,
    areaSqm: 128,
    matchScore: 96,
    tags: "Sunlit courtyard · 4 min to artisan bakery",
    primaryImage: "/images/property-parkhurst.jpg",
    primaryImageAlt: "Modern courtyard home in Parkhurst, Johannesburg",
    replyText:
      "Here is a second strong match in Parkhurst — quiet tree-lined street, private sunlit courtyard, and 350m from 4th Avenue cafés and bakeries.",
  },
];

const VIEWING_SLOTS = [
  "Sat, 10:00 AM",
  "Sat, 14:00 PM",
  "Sun, 11:00 AM",
];

const QUICK_PROMPTS = [
  "Two-bedroom quiet street near a bakery",
  "Sunlit courtyard home in Parkhurst",
  "Modern 2-bed with south-facing bathroom",
];

type CardViewMode = "property" | "nearby" | "criteria" | "booking" | "confirmed";

export function TakatsoChatCard({
  focusTrigger,
  onOpenCohort,
}: {
  focusTrigger: number;
  onOpenCohort: (role: CohortRole) => void;
}) {
  const [propertyIndex, setPropertyIndex] = useState(0);
  const [viewMode, setViewMode] = useState<CardViewMode>("property");
  const [showRoomView, setShowRoomView] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(VIEWING_SLOTS[0]);
  const [userPrompt, setUserPrompt] = useState(
    "I’m looking for a two-bedroom home in a quiet neighbourhood, somewhere close to a bakery."
  );
  const [draftQuery, setDraftQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeProperty = PROPERTIES[propertyIndex];

  const triggerSearchingPulse = () => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    setIsSearching(true);
    searchTimerRef.current = setTimeout(() => {
      setIsSearching(false);
    }, 650);
  };

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (focusTrigger > 0) {
      setViewMode("criteria");
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [focusTrigger]);

  const handleShowMoreOptions = () => {
    const nextIdx = (propertyIndex + 1) % PROPERTIES.length;
    setPropertyIndex(nextIdx);
    setShowRoomView(false);
    setViewMode("property");
    triggerSearchingPulse();
    trackEvent("hero_chat_interact", {
      action: "show_more_options",
      propertyId: PROPERTIES[nextIdx].id,
    });
  };

  const handleWhatsNearby = () => {
    setViewMode((prev) => (prev === "nearby" ? "property" : "nearby"));
    triggerSearchingPulse();
    trackEvent("hero_chat_interact", {
      action: "whats_nearby",
      propertyId: activeProperty.id,
    });
  };

  const handleChangeCriteria = () => {
    setViewMode((prev) => (prev === "criteria" ? "property" : "criteria"));
    trackEvent("hero_chat_interact", {
      action: "change_criteria",
      propertyId: activeProperty.id,
    });
    setTimeout(() => inputRef.current?.focus(), 120);
  };

  const handleBookViewing = () => {
    setViewMode("booking");
    trackEvent("hero_chat_interact", {
      action: "book_viewing",
      propertyId: activeProperty.id,
    });
  };

  const handleConfirmViewing = () => {
    setViewMode("confirmed");
    triggerSearchingPulse();
    trackEvent("hero_chat_interact", {
      action: "confirm_viewing",
      propertyId: activeProperty.id,
      detail: selectedSlot,
    });
  };

  const handleToggleRoom = () => {
    const next = !showRoomView;
    setShowRoomView(next);
    trackEvent("hero_chat_interact", {
      action: "toggle_room",
      propertyId: activeProperty.id,
      detail: next ? "south_facing_bath" : "exterior",
    });
  };

  const handleSubmitCriteria = (queryText: string) => {
    const cleaned = queryText.trim();
    if (!cleaned) return;
    setUserPrompt(cleaned);
    setDraftQuery("");
    const lower = cleaned.toLowerCase();
    const nextIdx =
      lower.includes("parkhurst") || lower.includes("courtyard") ? 1 : 0;
    setPropertyIndex(nextIdx);
    setShowRoomView(lower.includes("bath") && nextIdx === 0);
    setViewMode("property");
    triggerSearchingPulse();
    trackEvent("hero_chat_interact", {
      action: "custom_query",
      propertyId: PROPERTIES[nextIdx].id,
      detail: cleaned,
    });
  };

  const currentImage =
    showRoomView && activeProperty.roomImage
      ? activeProperty.roomImage
      : activeProperty.primaryImage;

  const currentImageAlt =
    showRoomView && activeProperty.roomAlt
      ? activeProperty.roomAlt
      : activeProperty.primaryImageAlt;

  return (
    <div
      className="relative w-full rounded-[24px] border border-white/80 bg-[#FAF9F7]/92 p-3.5 sm:p-5 backdrop-blur-md shadow-[0_24px_48px_-12px_rgba(24,24,27,0.16)]"
      aria-label="Takatso interactive property search preview"
    >
      {/* Card Header */}
      <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#22C55E] ring-4 ring-[#22C55E]/15"
            aria-hidden="true"
          />
          <span className="truncate text-[12px] font-semibold tracking-tight text-ink sm:text-[13px]">
            Takatso — Real Estate Intelligence
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium text-secondary sm:text-[12px]">
          {/* Animated Waveform Icon */}
          <span className="inline-flex h-3.5 items-center gap-[2px]" aria-hidden="true">
            {[0.5, 1, 0.7, 0.4].map((scale, i) => (
              <motion.span
                key={i}
                className="w-[2px] rounded-full bg-secondary"
                animate={
                  isSearching
                    ? { height: ["5px", "14px", "6px"] }
                    : { height: `${Math.round(scale * 11)}px` }
                }
                transition={
                  isSearching
                    ? {
                        duration: 0.5,
                        repeat: Infinity,
                        delay: i * 0.1,
                        ease: "easeInOut",
                      }
                    : { duration: 0.2 }
                }
              />
            ))}
          </span>
          <span>{isSearching ? "Searching..." : "Ready"}</span>
        </div>
      </div>

      {/* Message 1: User (Right Aligned) */}
      <motion.div
        key={userPrompt}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mb-3.5 flex items-start justify-end gap-2 sm:gap-2.5"
      >
        <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-subtle bg-surface text-secondary shadow-2xs sm:h-8 sm:w-8">
          <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
        </div>
        <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-subtle/60 bg-surface-muted px-3 py-2 text-[12.5px] leading-snug text-ink sm:max-w-[85%] sm:px-3.5 sm:py-2.5 sm:text-[13px]">
          “{userPrompt}”
        </div>
      </motion.div>

      {/* Message 2: Takatso (Left Aligned) */}
      <div className="flex items-start gap-2.5">
        <TakatsoAvatar size="md" className="mt-0.5" />

        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-subtle/70 bg-surface p-3.5 shadow-[0_8px_24px_-12px_rgba(24,24,27,0.08)]">
          <AnimatePresence mode="wait">
            {viewMode === "nearby" ? (
              <motion.div
                key="nearby"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <p className="text-[13px] leading-snug text-ink">
                  Here is what surrounds{" "}
                  <span className="font-semibold">{activeProperty.location}</span>:
                </p>
                <div className="space-y-2 rounded-xl border border-subtle bg-canvas/70 p-3">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <Coffee className="h-3.5 w-3.5 text-terracotta" />
                      Artisan Bakery &amp; Café
                    </span>
                    <span className="font-mono text-[11.5px] text-sage font-semibold">
                      3 min walk
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <Trees className="h-3.5 w-3.5 text-sage" />
                      Greenbelt Park &amp; Trail
                    </span>
                    <span className="font-mono text-[11.5px] text-secondary">
                      5 min walk
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <Volume2 className="h-3.5 w-3.5 text-secondary" />
                      Quiet Cul-de-sac Rating
                    </span>
                    <span className="font-mono text-[11.5px] text-sage font-semibold">
                      94 / 100
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode("property")}
                    className="flex-1 rounded-[10px] border border-subtle bg-surface px-3 py-2 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                  >
                    Back to Property
                  </button>
                  <button
                    type="button"
                    onClick={handleBookViewing}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-terracotta px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-terracotta-hover"
                  >
                    <span>Book Viewing</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            ) : viewMode === "criteria" ? (
              <motion.div
                key="criteria"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <p className="text-[13px] leading-snug text-ink">
                  Describe the light, layout, or neighborhood vibe you want, and I’ll update your match:
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmitCriteria(draftQuery);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={draftQuery}
                    onChange={(e) => setDraftQuery(e.target.value)}
                    placeholder="e.g. Sunlit courtyard in Parkhurst..."
                    aria-label="Describe your ideal home criteria"
                    className="min-w-0 flex-1 rounded-[10px] border border-subtle bg-canvas px-3 py-2 text-base sm:text-[13.5px] text-ink placeholder:text-muted focus:border-terracotta focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send updated home criteria"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-terracotta text-white transition-colors hover:bg-terracotta-hover"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSubmitCriteria(prompt)}
                      className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11px] font-medium text-secondary transition-colors hover:border-terracotta hover:text-ink"
                    >
                      <Sparkles className="h-2.5 w-2.5 text-terracotta" />
                      <span>{prompt}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`${activeProperty.id}-${viewMode}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
              >
                <p className="mb-3 text-[13px] leading-snug text-ink">
                  {activeProperty.replyText}
                </p>

                {/* Embedded Property Artifact Card */}
                <div className="overflow-hidden rounded-[16px] border border-subtle bg-surface">
                  <div className="relative h-40 w-full overflow-hidden bg-surface-muted sm:h-44">
                    <img
                      src={currentImage}
                      alt={currentImageAlt}
                      className="h-full w-full object-cover transition-transform duration-500"
                    />
                    <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-semibold text-ink shadow-sm backdrop-blur-xs">
                      <CheckCircle2
                        className="h-3.5 w-3.5 fill-sage text-white"
                        aria-hidden="true"
                      />
                      <span>{activeProperty.matchScore}% Match</span>
                    </div>

                    {activeProperty.roomImage && (
                      <button
                        type="button"
                        onClick={handleToggleRoom}
                        aria-label={
                          showRoomView
                            ? "Show exterior view of property"
                            : "Inspect south-facing bathroom room asset"
                        }
                        className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-ink"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
                        <span>
                          {showRoomView
                            ? "Exterior view"
                            : `View ${activeProperty.roomLabel}`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1 text-[13px] font-semibold text-ink">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 text-ink"
                          aria-hidden="true"
                        />
                        <span className="truncate">{activeProperty.location}</span>
                      </div>
                      <span className="shrink-0 text-[15px] font-bold tracking-tight text-ink tabular-nums">
                        {activeProperty.price}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] font-medium text-secondary tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                        {activeProperty.beds} Beds
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bath className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                        {activeProperty.baths} Baths
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Maximize2 className="h-3 w-3 text-muted" aria-hidden="true" />
                        {activeProperty.areaSqm} m²
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-secondary">
                      <span
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sage/15 text-sage"
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                      <span className="truncate">{activeProperty.tags}</span>
                    </div>

                    {/* Action Area: Book / Slot Picker / Confirmed */}
                    {viewMode === "booking" ? (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-subtle bg-canvas p-2.5">
                        <div className="flex items-center justify-between text-[11.5px] font-semibold text-ink">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-terracotta" />
                            Select viewing time:
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewMode("property")}
                            className="text-muted hover:text-ink"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {VIEWING_SLOTS.map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setSelectedSlot(slot)}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                                selectedSlot === slot
                                  ? "border-terracotta bg-terracotta text-white"
                                  : "border-subtle bg-surface text-ink hover:border-terracotta/50"
                              }`}
                            >
                              {slot}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={handleConfirmViewing}
                          aria-label="Confirm viewing reservation"
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-ink px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-ink/90"
                        >
                          <span>Confirm {selectedSlot}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : viewMode === "confirmed" ? (
                      <div className="mt-3 rounded-xl border border-sage/30 bg-sage/8 p-3">
                        <div className="flex items-start gap-2">
                          <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                          <div className="text-[12px] leading-snug text-ink">
                            <p className="font-semibold text-sage">
                              Viewing reserved for {selectedSlot}
                            </p>
                            <p className="mt-0.5 text-secondary">
                              {activeProperty.location}. Join early access to sync calendar invites.
                            </p>
                            <div className="mt-2 flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onOpenCohort("home_seeker")}
                                className="font-semibold text-terracotta underline-offset-2 hover:underline"
                              >
                                Join Evaluation Cohort →
                              </button>
                              <button
                                type="button"
                                onClick={() => setViewMode("property")}
                                className="text-muted hover:text-ink"
                              >
                                Reset
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleBookViewing}
                        aria-label="Book a viewing for this property"
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-terracotta px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
                      >
                        <span>Book a Viewing</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Quick-Reply Interactive Chips */}
      <div
        className="mt-3.5 flex flex-wrap items-center justify-end gap-2"
        role="group"
        aria-label="Takatso quick actions"
      >
        <button
          type="button"
          onClick={handleShowMoreOptions}
          aria-label="Show more property options"
          className="rounded-full border border-subtle bg-surface px-3 py-1.5 text-[11.5px] font-medium text-ink shadow-2xs transition-colors hover:border-terracotta/50 hover:bg-surface-muted/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
        >
          {propertyIndex === 0 ? "Show more options" : "Back to top match"}
        </button>
        <button
          type="button"
          onClick={handleWhatsNearby}
          aria-label="Check what is nearby this property"
          className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium shadow-2xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
            viewMode === "nearby"
              ? "border-terracotta bg-terracotta/10 text-terracotta"
              : "border-subtle bg-surface text-ink hover:border-terracotta/50 hover:bg-surface-muted/60"
          }`}
        >
          What&apos;s nearby?
        </button>
        <button
          type="button"
          onClick={handleChangeCriteria}
          aria-label="Change search criteria"
          className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium shadow-2xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
            viewMode === "criteria"
              ? "border-terracotta bg-terracotta/10 text-terracotta"
              : "border-subtle bg-surface text-ink hover:border-terracotta/50 hover:bg-surface-muted/60"
          }`}
        >
          Change criteria
        </button>
      </div>
    </div>
  );
}
