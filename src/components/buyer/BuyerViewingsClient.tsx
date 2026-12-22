"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, Clock, Lock, MessageSquare } from "lucide-react";
import { BookViewingModal } from "./BookViewingModal";
import type { BuyerViewing, ViewingStatus } from "@/lib/buyerTypes";

type FilterTab = "all" | ViewingStatus;

function statusPill(status: ViewingStatus) {
  if (status === "confirmed") {
    return {
      label: "Confirmed",
      cls: "bg-[#3D5A4C] text-white",
      icon: CheckCircle2,
    };
  }
  if (status === "rescheduled") {
    return {
      label: "Rescheduled",
      cls: "bg-[#27272A] text-[#F4F4F5] border border-[#3F3F46]",
      icon: Clock,
    };
  }
  if (status === "completed") {
    return {
      label: "Completed",
      cls: "bg-[#27272A] text-[#A1A1AA]",
      icon: CheckCircle2,
    };
  }
  return {
    label: "Pending Realtor Confirmation",
    cls: "bg-[#C86D51] text-white",
    icon: Clock,
  };
}

export function BuyerViewingsClient({
  initialViewings,
}: {
  initialViewings: BuyerViewing[];
}) {
  const [viewings, setViewings] = useState<BuyerViewing[]>(initialViewings);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [rescheduleTarget, setRescheduleTarget] = useState<BuyerViewing | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: viewings.length,
      pending: viewings.filter((v) => v.status === "pending").length,
      confirmed: viewings.filter((v) => v.status === "confirmed").length,
      rescheduled: viewings.filter((v) => v.status === "rescheduled").length,
      completed: viewings.filter((v) => v.status === "completed").length,
    }),
    [viewings]
  );

  const filtered = useMemo(
    () =>
      activeTab === "all"
        ? viewings
        : viewings.filter((v) => v.status === activeTab),
    [viewings, activeTab]
  );

  const handleCancel = async (viewingId: string) => {
    setBusyId(viewingId);
    try {
      const res = await fetch(
        `/api/buyer/viewings/${encodeURIComponent(viewingId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setViewings((prev) => prev.filter((v) => v.id !== viewingId));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadIcs = (viewing: BuyerViewing) => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//4D Estates//Buyer Viewing//EN",
      "BEGIN:VEVENT",
      `SUMMARY:4D Estates Viewing — ${viewing.artifact_title}`,
      `LOCATION:${viewing.internal_address || viewing.artifact_suburb}`,
      `DESCRIPTION:${viewing.buyer_raw_desire.replace(/\n/g, " ")}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `viewing-${viewing.id.slice(0, 8)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: "all", label: "All", count: counts.all },
    { key: "pending", label: "Pending", count: counts.pending },
    { key: "confirmed", label: "Confirmed", count: counts.confirmed },
    { key: "rescheduled", label: "Rescheduled", count: counts.rescheduled },
    { key: "completed", label: "Completed", count: counts.completed },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#26262A] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-extrabold tracking-[-0.025em] text-[#F4F4F5] sm:text-[32px]">
            Viewings
          </h1>
          <p className="mt-1 text-[13.5px] text-[#A1A1AA]">
            Your coordinated viewing schedule with Thenjiwe. Exact street
            addresses unlock once confirmed by the realtor.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-[12px] border border-[#2A2A2E] bg-[#161618] p-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                activeTab === tab.key
                  ? "bg-[#27272A] text-[#F4F4F5]"
                  : "text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {/* Timeline List */}
      <div className="mt-6 space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-[20px] border border-[#2A2A2E] bg-[#161618] px-6 py-16 text-center">
            <p className="text-[14.5px] text-[#A1A1AA]">
              No viewing appointments in this filter yet.
            </p>
            <Link
              href="/buyer"
              className="mt-5 inline-flex rounded-[10px] bg-[#C86D51] px-5 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#B55E44]"
            >
              Discover Homes with Thenjiwe →
            </Link>
          </div>
        ) : (
          filtered.map((viewing) => {
            const pill = statusPill(viewing.status);
            const StatusIcon = pill.icon;
            return (
              <article
                key={viewing.id}
                className="grid grid-cols-1 gap-5 rounded-[18px] border border-[#2A2A2E] bg-[#161618] p-4 sm:p-5 lg:grid-cols-12 lg:items-start"
              >
                {/* Date & Slot */}
                <div className="lg:col-span-2">
                  <div className="rounded-[12px] border border-[#C86D51]/30 bg-[#C86D51]/10 px-3 py-2.5">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#E8A08A]">
                      {viewing.requested_slot}
                    </p>
                  </div>
                </div>

                {/* Cover Thumbnail */}
                <div className="lg:col-span-3">
                  <div className="h-36 overflow-hidden rounded-[12px] bg-[#1F1F22] lg:h-32">
                    {viewing.artifact_cover_url ? (
                      <img
                        src={viewing.artifact_cover_url}
                        alt={viewing.artifact_title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[12px] text-[#71717A]">
                        No preview
                      </div>
                    )}
                  </div>
                </div>

                {/* Details, Address Reveal & Brief */}
                <div className="lg:col-span-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-[17px] font-bold text-[#F4F4F5]">
                      {viewing.artifact_suburb || viewing.artifact_title}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${pill.cls}`}
                    >
                      <StatusIcon className="h-3 w-3" aria-hidden="true" />
                      {pill.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#A1A1AA]">
                    {viewing.artifact_title}
                    {viewing.artifact_beds
                      ? ` · ${viewing.artifact_beds} Bed, ${viewing.artifact_baths} Bath`
                      : ""}
                  </p>

                  {/* Strict Address Reveal Rule */}
                  {viewing.status === "confirmed" && viewing.internal_address ? (
                    <p className="mt-1.5 text-[13px] font-medium text-[#9BC1AE]">
                      {viewing.internal_address}
                    </p>
                  ) : (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] text-[#71717A]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      <span>Address available upon confirmation</span>
                    </p>
                  )}

                  {/* Brief Sent */}
                  <div className="mt-3 rounded-[12px] border border-[#2A2A2E] bg-[#1F1F22]/75 p-3">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#F4F4F5]">
                      <MessageSquare className="h-3.5 w-3.5 text-[#C86D51]" aria-hidden="true" />
                      <span>Brief sent by Thenjiwe on your behalf</span>
                    </p>
                    <p className="mt-1 text-[12.5px] italic leading-relaxed text-[#A1A1AA]">
                      &ldquo;{viewing.buyer_raw_desire}&rdquo;
                    </p>
                  </div>

                  {viewing.priority_features.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {viewing.priority_features.map((feat) => (
                        <span
                          key={feat}
                          className="rounded-md border border-[#2A2A2E] bg-[#1F1F22] px-2 py-0.5 text-[11px] font-medium text-[#D4D4D8]"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 sm:flex-row lg:col-span-2 lg:flex-col">
                  <button
                    type="button"
                    onClick={() => handleDownloadIcs(viewing)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-3 text-[12px] font-semibold text-[#F4F4F5] hover:border-[#C86D51]/50"
                  >
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add to Calendar</span>
                  </button>
                  {viewing.artifact_id && (
                    <button
                      type="button"
                      onClick={() => setRescheduleTarget(viewing)}
                      className="inline-flex h-9 w-full items-center justify-center rounded-[10px] px-3 text-[12px] font-semibold text-[#E4E4E7] hover:bg-[#1F1F22]"
                    >
                      Request New Time
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === viewing.id}
                    onClick={() => void handleCancel(viewing.id)}
                    className="inline-flex h-9 w-full items-center justify-center rounded-[10px] px-3 text-[12px] font-medium text-[#71717A] hover:text-[#E8A08A] disabled:opacity-50"
                  >
                    Cancel Viewing
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {rescheduleTarget && rescheduleTarget.artifact_id && (
        <BookViewingModal
          artifactId={rescheduleTarget.artifact_id}
          artifactTitle={rescheduleTarget.artifact_title}
          defaultDesire={rescheduleTarget.buyer_raw_desire}
          priorityFeatures={rescheduleTarget.priority_features}
          existingViewingId={rescheduleTarget.id}
          onClose={() => setRescheduleTarget(null)}
          onBooked={(slot) => {
            setViewings((prev) =>
              prev.map((v) =>
                v.id === rescheduleTarget.id
                  ? { ...v, status: "rescheduled", requested_slot: slot }
                  : v
              )
            );
          }}
        />
      )}
    </div>
  );
}
