"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { format } from "date-fns";
import {
  Check,
  Copy,
  Mail,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import {
  formatZar,
  type AvailabilityRules,
  type Introduction,
  type IntroStatus,
} from "@/lib/realtorTypes";

type FilterTab = "all" | IntroStatus;

const DEFAULT_SLOTS = ["09:00 AM", "10:00 AM", "11:30 AM", "14:00 PM", "16:00 PM"];

function statusBadgeStyle(status: IntroStatus): string {
  if (status === "confirmed") return "bg-sage/12 text-sage border border-sage/25";
  if (status === "rescheduled") return "bg-surface-muted text-ink border border-subtle";
  if (status === "completed") return "bg-surface-muted text-secondary border border-subtle";
  return "bg-[#F9EAE4] text-terracotta border border-terracotta/25";
}

function statusLabel(status: IntroStatus): string {
  if (status === "confirmed") return "Confirmed";
  if (status === "rescheduled") return "Rescheduled";
  if (status === "completed") return "Completed";
  return "Pending";
}

export function IntroductionsClient({
  initialIntroductions,
  availabilityRules,
}: {
  initialIntroductions: Introduction[];
  availabilityRules: AvailabilityRules;
}) {
  const [introductions, setIntroductions] =
    useState<Introduction[]>(initialIntroductions);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Introduction | null>(
    null
  );
  const [pickedDate, setPickedDate] = useState<Date | undefined>(new Date());
  const [pickedSlot, setPickedSlot] = useState<string>(DEFAULT_SLOTS[1]);

  // Message Buyer modal
  const [messageTarget, setMessageTarget] = useState<Introduction | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const counts = useMemo(() => {
    return {
      all: introductions.length,
      pending: introductions.filter((i) => i.status === "pending").length,
      confirmed: introductions.filter((i) => i.status === "confirmed").length,
      rescheduled: introductions.filter((i) => i.status === "rescheduled").length,
      completed: introductions.filter((i) => i.status === "completed").length,
    };
  }, [introductions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return introductions.filter((item) => {
      if (activeTab !== "all" && item.status !== activeTab) return false;
      if (!q) return true;
      return (
        item.buyer_name.toLowerCase().includes(q) ||
        item.artifact_title.toLowerCase().includes(q) ||
        item.artifact_suburb.toLowerCase().includes(q) ||
        item.buyer_raw_desire.toLowerCase().includes(q)
      );
    });
  }, [introductions, activeTab, search]);

  const updateIntroduction = async (
    introId: string,
    payload: { status?: IntroStatus; requested_slot?: string }
  ) => {
    setBusyId(introId);
    setError(null);
    try {
      const res = await fetch(`/api/realtor/introductions/${introId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not update Introduction.");
        return;
      }
      setIntroductions((prev) =>
        prev.map((i) => (i.id === introId ? (data as Introduction) : i))
      );
    } catch {
      setError("Network error while updating Introduction.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReschedule = async () => {
    if (!rescheduleTarget || !pickedDate) return;
    const formatted = `${format(pickedDate, "EEEE, d MMM")}, ${pickedSlot}`;
    await updateIntroduction(rescheduleTarget.id, {
      status: "rescheduled",
      requested_slot: formatted,
    });
    setRescheduleTarget(null);
  };

  const blockedDates = useMemo(
    () =>
      (availabilityRules.blocked_dates || [])
        .map((iso) => new Date(`${iso}T00:00:00`))
        .filter((d) => !Number.isNaN(d.getTime())),
    [availabilityRules.blocked_dates]
  );

  const tabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: "all", label: "All", count: counts.all },
    { key: "pending", label: "Pending", count: counts.pending },
    { key: "confirmed", label: "Confirmed", count: counts.confirmed },
    { key: "rescheduled", label: "Rescheduled", count: counts.rescheduled },
    { key: "completed", label: "Completed", count: counts.completed },
  ];

  const briefText = (intro: Introduction) =>
    `Hi ${intro.buyer_name.split(" ")[0]}, confirming your 4D Estates viewing for ${intro.artifact_title} (${intro.requested_slot}). I noted your priorities: ${intro.priority_features.join(", ")}. Looking forward to meeting you.`;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-subtle pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            REALTOR PORTAL / INTRODUCTIONS
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[28px] font-extrabold tracking-[-0.025em] text-ink sm:text-[32px]">
              Introductions
            </h1>
            {counts.pending > 0 && (
              <span className="rounded-full bg-[#F9EAE4] px-3 py-1 text-[12px] font-semibold text-terracotta">
                {counts.pending} Pending Review
              </span>
            )}
          </div>
        </div>

        {/* Summary Stat Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-subtle bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-secondary">
            <span>Pending Review</span>
            <span className="rounded-full bg-[#F9EAE4] px-2 py-0.5 text-[11.5px] font-bold text-terracotta">
              {counts.pending}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-subtle bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-secondary">
            <span>Confirmed</span>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11.5px] font-bold text-ink">
              {counts.confirmed}
            </span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-subtle bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-secondary">
            <span>Total Matches</span>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11.5px] font-bold text-ink">
              {counts.all}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]"
          role="tablist"
          aria-label="Filter introductions by status"
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`transition-colors ${
                activeTab === tab.key
                  ? "font-semibold text-ink underline decoration-terracotta decoration-2 underline-offset-8"
                  : "font-medium text-secondary hover:text-ink"
              }`}
            >
              {tab.label}
              {tab.count > 0 ? ` (${tab.count})` : ""}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-[260px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by buyer or property..."
            className="h-9 w-full rounded-[10px] border border-subtle bg-surface pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[13px]"
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-[10px] border border-terracotta/30 bg-[#FDF8F6] px-4 py-2.5 text-[13px] font-medium text-terracotta"
        >
          {error}
        </p>
      )}

      {/* Brief Cards */}
      <div className="mt-5 space-y-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[20px] border border-subtle bg-surface px-6 py-16 text-center">
            <svg
              width="88"
              height="72"
              viewBox="0 0 88 72"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="mb-4 opacity-70"
              aria-hidden="true"
            >
              <path
                d="M44 66L12 50L44 34L76 50L44 66Z"
                stroke="#71717A"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <path
                d="M24 46V26L44 16V36L24 46Z"
                stroke="#18181B"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M64 46V26L44 16V36L64 46Z"
                stroke="#18181B"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M44 16L64 26L44 36L24 26L44 16Z"
                fill="#C86D51"
                fillOpacity="0.14"
                stroke="#C86D51"
                strokeWidth="1.2"
              />
            </svg>
            <p className="max-w-md text-[14.5px] leading-relaxed text-secondary">
              No introductions yet. Publish your first Property Artifact so
              Thenjiwe can start matching buyers to your portfolio.
            </p>
            <Link
              href="/dashboard/artifacts"
              className="mt-5 inline-flex items-center rounded-[10px] bg-terracotta px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-terracotta-hover"
            >
              Go to Property Artifacts
            </Link>
          </div>
        ) : (
          filtered.map((intro) => (
            <article
              key={intro.id}
              className="grid grid-cols-1 gap-5 rounded-[18px] border border-subtle bg-surface p-4 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] lg:grid-cols-12 lg:items-center lg:p-5"
            >
              {/* Thumbnail & Matched Property */}
              <div className="lg:col-span-3">
                <div className="relative h-36 w-full overflow-hidden rounded-[12px] bg-surface-muted sm:h-32">
                  {intro.artifact_cover_url ? (
                    <img
                      src={intro.artifact_cover_url}
                      alt={intro.artifact_title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[12px] text-muted">
                      No cover image
                    </div>
                  )}
                </div>
                <p className="mt-2 truncate text-[13px] font-semibold text-ink">
                  {intro.artifact_title}
                  {intro.artifact_price_zar > 0 && (
                    <span className="font-normal text-secondary">
                      {" "}
                      · {formatZar(intro.artifact_price_zar)}
                    </span>
                  )}
                </p>
              </div>

              {/* Slot & Buyer Info */}
              <div className="lg:col-span-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide ${statusBadgeStyle(
                    intro.status
                  )}`}
                >
                  {statusLabel(intro.status)}
                </span>
                <p className="mt-2 text-[12px] font-semibold text-ink">
                  {intro.requested_slot}
                </p>
                <div className="mt-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                    Buyer
                  </p>
                  <p className="text-[14.5px] font-bold text-ink">
                    {intro.buyer_name}
                  </p>
                  <p className="text-[11.5px] text-secondary">
                    Matched via Thenjiwe AI
                  </p>
                </div>
              </div>

              {/* Priority Features & Buyer Raw Desire */}
              <div className="lg:col-span-5">
                {intro.priority_features.length > 0 && (
                  <div>
                    <p className="text-[11.5px] font-semibold text-ink">
                      Priority Features
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {intro.priority_features.map((feat) => (
                        <span
                          key={feat}
                          className="rounded-full border border-terracotta/20 bg-[#FDF3EF] px-2.5 py-0.5 text-[11.5px] font-medium text-ink"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3">
                  <p className="text-[11.5px] font-semibold text-ink">
                    Buyer Desire
                  </p>
                  <p className="mt-1 text-[13px] italic leading-relaxed text-secondary">
                    &ldquo;{intro.buyer_raw_desire}&rdquo;
                  </p>
                </div>

                {intro.priority_assets.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {intro.priority_assets.map((thumb) => (
                      <div
                        key={thumb.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-subtle bg-canvas px-1.5 py-1 pr-2.5"
                      >
                        <img
                          src={thumb.storage_url}
                          alt={thumb.label}
                          className="h-7 w-7 rounded object-cover"
                        />
                        <span className="text-[11px] font-medium text-secondary">
                          {thumb.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="flex flex-col gap-2 sm:flex-row lg:col-span-2 lg:flex-col">
                <button
                  type="button"
                  disabled={busyId === intro.id || intro.status === "confirmed"}
                  onClick={() =>
                    updateIntroduction(intro.id, { status: "confirmed" })
                  }
                  className="inline-flex h-9 w-full items-center justify-center rounded-[10px] bg-terracotta px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:bg-sage/85"
                >
                  {intro.status === "confirmed" ? (
                    <>
                      <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Confirmed
                    </>
                  ) : (
                    "Confirm Viewing"
                  )}
                </button>
                <button
                  type="button"
                  disabled={busyId === intro.id}
                  onClick={() => {
                    setRescheduleTarget(intro);
                    setPickedDate(new Date());
                    setPickedSlot(DEFAULT_SLOTS[1]);
                  }}
                  className="inline-flex h-9 w-full items-center justify-center rounded-[10px] border border-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-muted disabled:opacity-60"
                >
                  Propose New Time
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessageTarget(intro);
                    setCopiedBrief(false);
                  }}
                  className="inline-flex h-9 w-full items-center justify-center rounded-[10px] border border-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                >
                  Message Buyer
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Propose New Time Modal (powered by react-day-picker) */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Propose new viewing time"
          onClick={() => setRescheduleTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border border-subtle bg-surface p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[18px] font-bold text-ink">
                Propose New Time
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-[13px] text-secondary">
              Select a date and slot for {rescheduleTarget.buyer_name} —{" "}
              {rescheduleTarget.artifact_title}.
            </p>

            <div className="mt-4 flex justify-center rounded-[14px] border border-subtle bg-canvas p-2">
              <DayPicker
                mode="single"
                selected={pickedDate}
                onSelect={setPickedDate}
                disabled={[{ before: new Date() }, ...blockedDates]}
                className="text-[13px]"
                style={
                  {
                    "--rdp-accent-color": "#C86D51",
                    "--rdp-accent-background-color": "#F9EAE4",
                  } as React.CSSProperties
                }
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {DEFAULT_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setPickedSlot(slot)}
                  className={`rounded-[10px] border px-2 py-2 text-[12px] font-semibold transition-colors ${
                    pickedSlot === slot
                      ? "border-terracotta bg-terracotta text-white"
                      : "border-subtle bg-surface text-ink hover:border-terracotta/50"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="flex-1 rounded-[10px] border border-subtle bg-surface py-2.5 text-[13px] font-semibold text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pickedDate || busyId === rescheduleTarget.id}
                onClick={handleSaveReschedule}
                className="flex-1 rounded-[10px] bg-terracotta py-2.5 text-[13px] font-semibold text-white hover:bg-terracotta-hover disabled:opacity-50"
              >
                Save Proposed Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Buyer / Copy Brief Modal */}
      {messageTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Message buyer"
          onClick={() => setMessageTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border border-subtle bg-surface p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[18px] font-bold text-ink">
                Message {messageTarget.buyer_name}
              </h2>
              <button
                type="button"
                onClick={() => setMessageTarget(null)}
                aria-label="Close message modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 rounded-[12px] border border-subtle bg-canvas p-3.5 text-[13px] leading-relaxed text-secondary">
              {briefText(messageTarget)}
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(briefText(messageTarget));
                  setCopiedBrief(true);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-ink text-[13px] font-semibold text-white hover:bg-ink/90"
              >
                {copiedBrief ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Copied Viewing Brief
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy Brief to Clipboard
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`mailto:${messageTarget.buyer_email}?subject=${encodeURIComponent(
                    `4D Estates Viewing — ${messageTarget.artifact_title}`
                  )}&body=${encodeURIComponent(briefText(messageTarget))}`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-subtle bg-surface text-[13px] font-semibold text-ink hover:bg-surface-muted"
                >
                  <Mail className="h-4 w-4 text-terracotta" aria-hidden="true" />
                  Email Buyer
                </a>
                <a
                  href={`https://wa.me/${messageTarget.buyer_phone.replace(
                    /[^\d]/g,
                    ""
                  )}?text=${encodeURIComponent(briefText(messageTarget))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-subtle bg-surface text-[13px] font-semibold text-ink hover:bg-surface-muted"
                >
                  <MessageSquare className="h-4 w-4 text-sage" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
