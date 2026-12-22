"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { format } from "date-fns";
import { Check, X } from "lucide-react";
import type { ArtifactAvailability } from "@/lib/buyerTypes";

const DEFAULT_SLOTS = ["09:00 AM", "10:00 AM", "11:30 AM", "14:00 PM", "16:00 PM"];

export function BookViewingModal({
  artifactId,
  artifactTitle,
  defaultDesire = "",
  priorityFeatures = [],
  existingViewingId = null,
  onClose,
  onBooked,
}: {
  artifactId: string;
  artifactTitle: string;
  defaultDesire?: string;
  priorityFeatures?: string[];
  existingViewingId?: string | null;
  onClose: () => void;
  onBooked?: (slot: string) => void;
}) {
  const [availability, setAvailability] = useState<ArtifactAvailability | null>(null);
  const [pickedDate, setPickedDate] = useState<Date | undefined>(new Date());
  const [pickedSlot, setPickedSlot] = useState(DEFAULT_SLOTS[1]);
  const [desireNote, setDesireNote] = useState(defaultDesire);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedSlot, setConfirmedSlot] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/buyer/artifacts/${encodeURIComponent(artifactId)}/availability`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setAvailability(data as ArtifactAvailability);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [artifactId]);

  const blockedDates = useMemo(
    () =>
      (availability?.blocked_dates || [])
        .map((iso) => new Date(`${iso}T00:00:00`))
        .filter((d) => !Number.isNaN(d.getTime())),
    [availability]
  );

  const handleConfirm = async () => {
    if (!pickedDate) return;
    setSubmitting(true);
    setError(null);
    const slotText = `${format(pickedDate, "EEEE, d MMM")}, ${pickedSlot}`;
    try {
      const endpoint = existingViewingId
        ? `/api/buyer/viewings/${encodeURIComponent(existingViewingId)}`
        : "/api/buyer/viewings";
      const method = existingViewingId ? "PATCH" : "POST";
      const body = existingViewingId
        ? { requested_slot: slotText, buyer_raw_desire: desireNote.trim() || undefined }
        : {
            artifact_id: artifactId,
            requested_slot: slotText,
            buyer_raw_desire: desireNote.trim(),
            priority_features: priorityFeatures,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not submit viewing request.");
        return;
      }
      setConfirmedSlot(slotText);
      onBooked?.(slotText);
    } catch {
      setError("Network error while booking viewing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={existingViewingId ? "Request new viewing time" : "Book a viewing"}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-5 text-[#F4F4F5] shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[19px] font-bold">
              {existingViewingId ? "Request New Time" : "Book a Viewing"}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#A1A1AA]">{artifactTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2A2A2E] bg-[#1F1F22] text-[#F4F4F5] hover:bg-[#2A2A2E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedSlot ? (
          <div className="mt-5 rounded-[14px] border border-[#3D5A4C]/60 bg-[#3D5A4C]/18 p-4 text-center">
            <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3D5A4C] text-white">
              <Check className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-[15px] font-semibold text-[#F4F4F5]">
              {existingViewingId ? "New time requested" : "Viewing request sent"}
            </p>
            <p className="mt-1 text-[13px] text-[#A1A1AA]">
              {confirmedSlot}. The realtor has received your brief and will reveal
              the exact street address upon confirmation.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] py-2.5 text-[13px] font-semibold text-[#F4F4F5]"
              >
                Done
              </button>
              <Link
                href="/buyer/viewings"
                onClick={onClose}
                className="flex-1 rounded-[10px] bg-[#C86D51] py-2.5 text-[13px] font-semibold text-white hover:bg-[#B55E44]"
              >
                View Schedule →
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-4 flex justify-center rounded-[14px] border border-[#2A2A2E] bg-[#111113] p-2">
              <DayPicker
                mode="single"
                selected={pickedDate}
                onSelect={setPickedDate}
                disabled={[{ before: new Date() }, ...blockedDates]}
                className="text-[13px] text-[#F4F4F5]"
                style={
                  {
                    "--rdp-accent-color": "#C86D51",
                    "--rdp-accent-background-color": "rgba(200,109,81,0.22)",
                  } as React.CSSProperties
                }
              />
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              {DEFAULT_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setPickedSlot(slot)}
                  className={`rounded-[10px] border px-2 py-2 text-[12px] font-semibold transition-colors ${
                    pickedSlot === slot
                      ? "border-[#C86D51] bg-[#C86D51] text-white"
                      : "border-[#2A2A2E] bg-[#1F1F22] text-[#E4E4E7] hover:border-[#C86D51]/50"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>

            <div className="mt-3.5">
              <label className="mb-1 block text-[12px] font-semibold text-[#D4D4D8]">
                Note for the realtor{" "}
                <span className="font-normal text-[#71717A]">(optional)</span>
              </label>
              <textarea
                rows={2}
                value={desireNote}
                onChange={(e) => setDesireNote(e.target.value)}
                placeholder="Tell the realtor which rooms or light details matter most..."
                className="w-full rounded-[10px] border border-[#2A2A2E] bg-[#111113] p-2.5 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[13px]"
              />
            </div>

            {error && (
              <p className="mt-3 text-[12.5px] font-medium text-[#E8A08A]">
                {error}
              </p>
            )}

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] py-2.5 text-[13px] font-semibold text-[#F4F4F5] hover:bg-[#2A2A2E]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pickedDate || submitting}
                onClick={handleConfirm}
                className="flex-1 rounded-[10px] bg-[#C86D51] py-2.5 text-[13px] font-semibold text-white hover:bg-[#B55E44] disabled:opacity-50"
              >
                {submitting ? "Sending..." : "Confirm Request"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
