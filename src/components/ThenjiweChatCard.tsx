"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  Bath,
  BedDouble,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  MapPin,
  Maximize2,
  Sparkles,
  TrainFront,
  Trees,
  User,
  Volume2,
} from "lucide-react";
import { ThenjiweAvatar } from "./BrandMarks";
import { trackEvent, type CohortRole } from "@/lib/analytics";

interface NearbyItem {
  label: string;
  distance: string;
  kind: "cafe" | "park" | "quiet" | "transit";
}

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
  roomImage?: string | null;
  roomLabel?: string | null;
  roomAlt?: string | null;
  nearby: NearbyItem[];
  replyText: string;
}

const INITIAL_PROPERTY: PropertyMatch = {
  id: "oakdale-jhb",
  location: "Oakdale, Johannesburg",
  price: "R2,400,000",
  beds: 2,
  baths: 2,
  areaSqm: 112,
  matchScore: 98,
  tags: "South-facing bathroom · Walk to bakery",
  primaryImage: "/images/property-oakdale.jpg",
  primaryImageAlt:
    "Modern two-bedroom home in Oakdale, Johannesburg at twilight",
  roomImage: "/images/property-oakdale-bath.jpg",
  roomLabel: "South-facing bath",
  roomAlt: "Sunlit south-facing travertine bathroom in Oakdale home",
  nearby: [
    { label: "Artisan Bakery & Café", distance: "3 min walk", kind: "cafe" },
    { label: "Greenbelt Park & Trail", distance: "5 min walk", kind: "park" },
    { label: "Quiet Cul-de-sac Rating", distance: "94 / 100", kind: "quiet" },
  ],
  replyText:
    "I found a perfect match for you. A modern two-bedroom home in Oakdale, with a south-facing bathroom and a bakery just a short walk away.",
};

const DEFAULT_USER_PROMPT =
  "I’m looking for a two-bedroom home in a quiet neighbourhood, somewhere close to a bakery.";

const VIEWING_SLOTS = ["Sat, 10:00 AM", "Sat, 14:00 PM", "Sun, 11:00 AM"];

const QUICK_PROMPTS = [
  "Mountain views and golden-hour light in Cape Town",
  "3-bed with home office & solar backup in Sandton",
  "Sunlit olive courtyard near cafés in Parkhurst",
  "Family home with reflection pool in Pretoria East",
];

type CardViewMode =
  | "property"
  | "no_match"
  | "nearby"
  | "booking"
  | "confirmed";

interface MatchApiResponse {
  ok?: boolean;
  hasMatch?: boolean;
  replyText?: string;
  matchScore?: number;
  recommendedView?: "primary" | "room";
  highlightTags?: string | null;
  fallback?: boolean;
  property?: {
    id: string;
    location: string;
    price: string;
    beds: number;
    baths: number;
    areaSqm: number;
    tags: string;
    primaryImage: string;
    primaryImageAlt: string;
    roomImage?: string | null;
    roomLabel?: string | null;
    roomAlt?: string | null;
    nearby?: NearbyItem[];
  } | null;
}

function NearbyIcon({ kind }: { kind: NearbyItem["kind"] }) {
  if (kind === "cafe") return <Coffee className="h-3.5 w-3.5 text-terracotta" />;
  if (kind === "park") return <Trees className="h-3.5 w-3.5 text-sage" />;
  if (kind === "transit") return <TrainFront className="h-3.5 w-3.5 text-secondary" />;
  return <Volume2 className="h-3.5 w-3.5 text-secondary" />;
}

export function ThenjiweChatCard({
  focusTrigger,
  onOpenCohort,
}: {
  focusTrigger: number;
  onOpenCohort: (role: CohortRole) => void;
}) {
  const [activeProperty, setActiveProperty] =
    useState<PropertyMatch>(INITIAL_PROPERTY);
  const [seenIds, setSeenIds] = useState<string[]>([INITIAL_PROPERTY.id]);
  const [noMatchMessage, setNoMatchMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CardViewMode>("property");
  const [showExamples, setShowExamples] = useState(false);
  const [showRoomView, setShowRoomView] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(VIEWING_SLOTS[0]);
  const [userPrompt, setUserPrompt] = useState(DEFAULT_USER_PROMPT);
  const [draftQuery, setDraftQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusTrigger > 0) {
      inputRef.current?.focus();
    }
  }, [focusTrigger]);

  const runLiveMatch = async (
    queryText: string,
    excludeIds: string[],
    resetSeenOnMatch: boolean
  ) => {
    setIsSearching(true);
    try {
      const response = await fetch("/api/property-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: queryText, excludeIds }),
      });

      const data = (await response.json().catch(() => ({}))) as MatchApiResponse;

      if (data.hasMatch && data.property) {
        const p = data.property;
        const matched: PropertyMatch = {
          id: p.id,
          location: p.location,
          price: p.price,
          beds: p.beds,
          baths: p.baths,
          areaSqm: p.areaSqm,
          matchScore: data.matchScore || 92,
          tags: data.highlightTags || p.tags,
          primaryImage: p.primaryImage,
          primaryImageAlt: p.primaryImageAlt,
          roomImage: p.roomImage || null,
          roomLabel: p.roomLabel || null,
          roomAlt: p.roomAlt || null,
          nearby: Array.isArray(p.nearby) ? p.nearby : INITIAL_PROPERTY.nearby,
          replyText:
            data.replyText ||
            `I matched a sample Property Artifact in ${p.location}.`,
        };
        setActiveProperty(matched);
        setNoMatchMessage(null);
        setShowRoomView(
          data.recommendedView === "room" && Boolean(matched.roomImage)
        );
        setSeenIds((prev) => {
          if (resetSeenOnMatch) return [matched.id];
          if (prev.includes(matched.id)) return [matched.id];
          return prev.length >= 4 ? [matched.id] : [...prev, matched.id];
        });
        setViewMode("property");
      } else {
        setNoMatchMessage(
          data.replyText ||
            "None of the 5 sample preview homes match that exact brief yet. Join Early Access so I can match you as real listings go live."
        );
        setViewMode("no_match");
      }
    } catch {
      setNoMatchMessage(
        "I had trouble reaching the matching service just now. Please try again in a moment, or join the Early Access waitlist."
      );
      setViewMode("no_match");
    } finally {
      setIsSearching(false);
    }
  };

  const handleShowMoreOptions = () => {
    if (isSearching) return;
    trackEvent("hero_chat_interact", {
      action: "show_more_options",
      propertyId: activeProperty.id,
    });
    const nextExclude = seenIds.length >= 5 ? [activeProperty.id] : seenIds;
    void runLiveMatch(userPrompt, nextExclude, false);
  };

  const handleWhatsNearby = () => {
    if (isSearching) return;
    setViewMode((prev) => (prev === "nearby" ? "property" : "nearby"));
    trackEvent("hero_chat_interact", {
      action: "whats_nearby",
      propertyId: activeProperty.id,
    });
  };

  const handleToggleExamples = () => {
    setShowExamples((prev) => !prev);
    trackEvent("hero_chat_interact", {
      action: "change_criteria",
      propertyId: activeProperty.id,
    });
    inputRef.current?.focus();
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
      detail: next ? "room_view" : "exterior",
    });
  };

  const handleSubmitCriteria = (queryText: string) => {
    const cleaned = queryText.trim();
    if (cleaned.length < 2 || isSearching) return;
    setUserPrompt(cleaned);
    setDraftQuery("");
    setShowExamples(false);
    trackEvent("hero_chat_interact", {
      action: "custom_query",
      propertyId: activeProperty.id,
      detail: cleaned,
    });
    void runLiveMatch(cleaned, [], true);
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
      aria-label="Thenjiwe interactive property search preview"
    >
      {/* Card Header */}
      <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <span className="truncate text-[12px] font-semibold tracking-tight text-ink sm:text-[13px]">
          Thenjiwe — Sample Preview
        </span>

        <div className="flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium text-secondary sm:text-[12px]">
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

      {/* Message 2: Thenjiwe (Left Aligned) */}
      <div className="flex items-start gap-2.5">
        <ThenjiweAvatar size="md" className="mt-0.5" />

        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-subtle/70 bg-surface p-3.5 shadow-[0_8px_24px_-12px_rgba(24,24,27,0.08)]">
          <AnimatePresence mode="wait">
            {isSearching ? (
              <motion.div
                key="searching"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="space-y-3 py-4"
              >
                <p className="text-[13px] font-medium text-ink">
                  Scanning sample Property Artifacts for your brief...
                </p>
                <div className="h-36 w-full animate-pulse rounded-[14px] bg-surface-muted" />
                <div className="space-y-2">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-surface-muted" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
                </div>
              </motion.div>
            ) : viewMode === "no_match" ? (
              <motion.div
                key="no_match"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="space-y-3.5"
              >
                <div className="inline-flex items-center rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11px] font-semibold text-secondary">
                  <span>0 sample matches</span>
                </div>
                <p className="text-[13px] leading-relaxed text-ink">
                  {noMatchMessage}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCohort("home_seeker")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-terracotta px-3.5 py-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-terracotta-hover"
                  >
                    <span>Join Early Access</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleExamples}
                    className="rounded-[10px] border border-subtle bg-surface px-3.5 py-2.5 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                  >
                    Try an example
                  </button>
                </div>
              </motion.div>
            ) : viewMode === "nearby" ? (
              <motion.div
                key={`nearby-${activeProperty.id}`}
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
                  {activeProperty.nearby.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2 font-medium text-ink">
                        <NearbyIcon kind={item.kind} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11.5px] font-semibold text-sage">
                        {item.distance}
                      </span>
                    </div>
                  ))}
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

                    {activeProperty.roomImage && activeProperty.roomLabel && (
                      <button
                        type="button"
                        onClick={handleToggleRoom}
                        aria-label={
                          showRoomView
                            ? "Show exterior view of property"
                            : `Inspect ${activeProperty.roomLabel} room asset`
                        }
                        className="absolute bottom-2.5 left-2.5 inline-flex items-center rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs transition-colors hover:bg-ink"
                      >
                        {showRoomView
                          ? "Exterior view"
                          : `View ${activeProperty.roomLabel}`}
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
                              Sample viewing reserved for {selectedSlot}
                            </p>
                            <p className="mt-0.5 text-secondary">
                              {activeProperty.location}. Join early access to sync real calendar invites.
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

      {/* Always-Visible Live Chat Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmitCriteria(draftQuery);
        }}
        className="mt-3.5 flex items-center gap-2 rounded-full border border-subtle bg-surface py-1.5 pl-4 pr-1.5 shadow-2xs transition-colors focus-within:border-terracotta focus-within:ring-2 focus-within:ring-terracotta/15"
      >
        <input
          ref={inputRef}
          type="text"
          maxLength={300}
          value={draftQuery}
          disabled={isSearching}
          onChange={(e) => setDraftQuery(e.target.value)}
          placeholder="Describe the home you want..."
          aria-label="Describe the home you want"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-base sm:text-[13.5px] text-ink placeholder:text-muted focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSearching || draftQuery.trim().length < 2}
          aria-label="Send message to Thenjiwe"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta text-white transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {/* Quick-Reply Interactive Buttons Below Chat Box */}
      <div
        className="mt-3 flex flex-wrap items-center justify-end gap-2"
        role="group"
        aria-label="Thenjiwe quick actions"
      >
        <button
          type="button"
          onClick={handleShowMoreOptions}
          disabled={isSearching}
          aria-label="Show more sample property options"
          className="rounded-full border border-subtle bg-surface px-3 py-1.5 text-[11.5px] font-medium text-ink shadow-2xs transition-colors hover:border-terracotta/50 hover:bg-surface-muted/60 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
        >
          Show more options
        </button>
        <button
          type="button"
          onClick={handleWhatsNearby}
          disabled={isSearching}
          aria-label="Check what is nearby this property"
          className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium shadow-2xs transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
            viewMode === "nearby"
              ? "border-terracotta bg-terracotta/10 text-terracotta"
              : "border-subtle bg-surface text-ink hover:border-terracotta/50 hover:bg-surface-muted/60"
          }`}
        >
          What&apos;s nearby?
        </button>
        <button
          type="button"
          onClick={handleToggleExamples}
          disabled={isSearching}
          aria-label="Show example search prompts"
          className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium shadow-2xs transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
            showExamples
              ? "border-terracotta bg-terracotta/10 text-terracotta"
              : "border-subtle bg-surface text-ink hover:border-terracotta/50 hover:bg-surface-muted/60"
          }`}
        >
          Try an example
        </button>
      </div>

      {/* Expandable Example Prompts */}
      <AnimatePresence>
        {showExamples && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 flex flex-wrap justify-end gap-1.5 pt-0.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSearching}
                  onClick={() => handleSubmitCriteria(prompt)}
                  className="inline-flex items-center gap-1 rounded-full border border-subtle bg-surface-muted/70 px-2.5 py-1 text-left text-[11px] font-medium text-secondary transition-colors hover:border-terracotta/50 hover:bg-surface hover:text-ink disabled:opacity-50"
                >
                  <Sparkles className="h-2.5 w-2.5 shrink-0 text-terracotta" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
