"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { format } from "date-fns";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Download,
  HardDrive,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  formatBytes,
  type AvailabilityRules,
  type SettingsPayload,
  type TimeWindow,
} from "@/lib/realtorTypes";

const DAYS: Array<{ key: string; label: string }> = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

export function CalendarSettingsClient({
  initialSettings,
}: {
  initialSettings: SettingsPayload;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialSettings.realtor.full_name);
  const [agencyName, setAgencyName] = useState(
    initialSettings.realtor.agency_name
  );
  const [email, setEmail] = useState(initialSettings.realtor.email);
  const [phone, setPhone] = useState(initialSettings.realtor.phone);
  const [rules, setRules] = useState<AvailabilityRules>(
    initialSettings.realtor.availability_rules
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [addDay, setAddDay] = useState("saturday");
  const [addStart, setAddStart] = useState("10:00");
  const [addEnd, setAddEnd] = useState("13:00");
  const [showAddWindow, setShowAddWindow] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/realtor/account", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || "Could not delete your account.");
        return;
      }
      router.push("/realtor/login");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const blockedDateObjects = useMemo(
    () =>
      (rules.blocked_dates || [])
        .map((iso) => new Date(`${iso}T00:00:00`))
        .filter((d) => !Number.isNaN(d.getTime())),
    [rules.blocked_dates]
  );

  const toggleWindow = (dayKey: string, idx: number) => {
    setRules((prev) => {
      const list = [...(prev.weekly[dayKey] || [])];
      list[idx] = { ...list[idx], enabled: !list[idx].enabled };
      return { ...prev, weekly: { ...prev.weekly, [dayKey]: list } };
    });
  };

  const handleAddWindow = (e: React.FormEvent) => {
    e.preventDefault();
    if (addStart >= addEnd) {
      setError("End time must be after start time.");
      return;
    }
    setError(null);
    const nextWindow: TimeWindow = {
      start: addStart,
      end: addEnd,
      enabled: true,
    };
    setRules((prev) => ({
      ...prev,
      weekly: {
        ...prev.weekly,
        [addDay]: [...(prev.weekly[addDay] || []), nextWindow],
      },
    }));
    setShowAddWindow(false);
  };

  const handleBlockedSelect = (dates: Date[] | undefined) => {
    const isoList = (dates || [])
      .map((d) => format(d, "yyyy-MM-dd"))
      .sort();
    setRules((prev) => ({ ...prev, blocked_dates: isoList }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await fetch("/api/realtor/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          agency_name: agencyName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          availability_rules: rules,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not save settings.");
        return;
      }
      setSavedNotice("Availability and profile settings saved.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportIcs = () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//4D Estates//Thenjiwe Availability//EN",
      "CALSCALE:GREGORIAN",
      ...rules.blocked_dates.map((iso) =>
        [
          "BEGIN:VEVENT",
          `DTSTART;VALUE=DATE:${iso.replace(/-/g, "")}`,
          `SUMMARY:Unavailable — Blocked in 4D Estates`,
          "END:VEVENT",
        ].join("\r\n")
      ),
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "4d-estates-availability.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const capacityPct = Math.min(
    100,
    Math.round(
      (initialSettings.active_artifacts /
        Math.max(1, initialSettings.capacity_limit)) *
        100
    )
  );
  const storagePct = Math.min(
    100,
    Math.round(
      (initialSettings.storage.used_bytes /
        Math.max(1, initialSettings.storage.cap_bytes)) *
        100
    )
  );
  const remainingSlots = Math.max(
    0,
    initialSettings.capacity_limit - initialSettings.active_artifacts
  );

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Dashboard / Calendar &amp; Settings
          </p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold tracking-[-0.025em] text-ink sm:text-[32px]">
            Calendar &amp; Settings
          </h1>
          <p className="mt-1 text-[13.5px] text-secondary">
            Manage your viewing availability and platform capacity. Thenjiwe
            references this schedule when booking viewings with buyers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex h-10 items-center rounded-[10px] bg-terracotta px-5 text-[13px] font-semibold text-white hover:bg-terracotta-hover disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={handleExportIcs}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-subtle bg-surface px-4 text-[13px] font-semibold text-ink hover:bg-surface-muted"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .ics</span>
          </button>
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
      {savedNotice && (
        <p className="mt-4 rounded-[10px] border border-sage/25 bg-sage/8 px-4 py-2.5 text-[13px] font-medium text-sage">
          {savedNotice}
        </p>
      )}

      {/* Weekly Viewing Availability + Buffer Rules */}
      <section className="mt-6 rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-display text-[18px] font-bold text-ink">
              Weekly Viewing Availability
            </h2>
            <p className="mt-0.5 text-[13px] text-secondary">
              Select the days and time windows you are available for client
              viewings. Thenjiwe avoids double-booking.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 text-[12px] font-medium text-secondary">
              <span>Min notice</span>
              <select
                value={rules.min_notice_hours}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    min_notice_hours: Number(e.target.value),
                  }))
                }
                className="bg-transparent font-semibold text-ink focus:outline-none"
              >
                <option value={12}>12h</option>
                <option value={24}>24h</option>
                <option value={48}>48h</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-2 rounded-[10px] border border-subtle bg-canvas px-3 py-1.5 text-[12px] font-medium text-secondary">
              <span>Buffer</span>
              <select
                value={rules.buffer_minutes}
                onChange={(e) =>
                  setRules((prev) => ({
                    ...prev,
                    buffer_minutes: Number(e.target.value),
                  }))
                }
                className="bg-transparent font-semibold text-ink focus:outline-none"
              >
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={60}>60 min</option>
              </select>
            </label>
          </div>
        </div>

        <div className="mt-5 divide-y divide-subtle rounded-[14px] border border-subtle overflow-hidden">
          {DAYS.map((day) => {
            const windows = rules.weekly[day.key] || [];
            const isSaturday = day.key === "saturday";
            return (
              <div
                key={day.key}
                className={`grid grid-cols-1 items-center gap-3 px-4 py-3 sm:grid-cols-12 ${
                  isSaturday ? "bg-[#FDF3EF]/85" : "bg-surface"
                }`}
              >
                <div
                  className={`text-[13.5px] font-semibold sm:col-span-2 ${
                    isSaturday ? "text-terracotta" : "text-ink"
                  }`}
                >
                  {day.label}
                </div>
                <div className="flex flex-wrap gap-2.5 sm:col-span-10">
                  {windows.length === 0 ? (
                    <span className="rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-[12.5px] text-muted">
                      All Day Blocked
                    </span>
                  ) : (
                    windows.map((win, idx) => (
                      <button
                        key={`${day.key}-${idx}`}
                        type="button"
                        onClick={() => toggleWindow(day.key, idx)}
                        className={`inline-flex items-center gap-3 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                          win.enabled
                            ? isSaturday
                              ? "border-terracotta/40 bg-white text-ink"
                              : "border-subtle bg-canvas text-ink"
                            : "border-subtle bg-surface-muted/60 text-muted"
                        }`}
                      >
                        <span className="tabular-nums">
                          {win.start} – {win.end}
                        </span>
                        {win.label && (
                          <span className="hidden text-[11px] font-semibold text-terracotta sm:inline">
                            {win.label}
                          </span>
                        )}
                        <span
                          className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                            win.enabled ? "bg-ink" : "bg-subtle"
                          }`}
                          aria-hidden="true"
                        >
                          <span
                            className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                              win.enabled ? "translate-x-3.5" : "translate-x-0.5"
                            }`}
                          />
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAddWindow(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-subtle bg-canvas px-3.5 py-2 text-[12.5px] font-semibold text-ink hover:bg-surface-muted"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Time Window</span>
          </button>
          <p className="text-[11.5px] text-muted">
            Export `.ics` anytime to sync blocked dates with Google Calendar or
            Outlook.
          </p>
        </div>
      </section>

      {/* Blocked Dates Calendar (react-day-picker framework) */}
      <section className="mt-6 rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4.5 w-4.5 text-terracotta" aria-hidden="true" />
              <h2 className="font-display text-[18px] font-bold text-ink">
                Blocked Dates
              </h2>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-secondary">
              Click dates on the calendar to block holidays or private
              commitments. Thenjiwe will never propose viewing appointments on
              blocked days.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {rules.blocked_dates.length === 0 ? (
                <span className="text-[12.5px] text-muted">
                  No dates blocked yet.
                </span>
              ) : (
                rules.blocked_dates.map((iso) => (
                  <span
                    key={iso}
                    className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/25 bg-[#FDF3EF] px-2.5 py-1 font-mono text-[11.5px] font-medium text-ink"
                  >
                    <span>{iso}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setRules((prev) => ({
                          ...prev,
                          blocked_dates: prev.blocked_dates.filter(
                            (d) => d !== iso
                          ),
                        }))
                      }
                      aria-label={`Unblock ${iso}`}
                      className="text-secondary hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex justify-center rounded-[16px] border border-subtle bg-canvas p-3 lg:col-span-7">
            <DayPicker
              mode="multiple"
              selected={blockedDateObjects}
              onSelect={handleBlockedSelect}
              disabled={{ before: new Date() }}
              className="text-[13.5px]"
              style={
                {
                  "--rdp-accent-color": "#C86D51",
                  "--rdp-accent-background-color": "#F9EAE4",
                } as React.CSSProperties
              }
            />
          </div>
        </div>
      </section>

      {/* Agency Profile, Capacity & Media Storage */}
      <section className="mt-6 rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6">
        <h2 className="font-display text-[18px] font-bold text-ink">
          Agency Profile &amp; Platform Capacity
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Agency Details */}
          <div className="space-y-4 lg:col-span-6">
            <p className="text-[11.5px] text-muted">
              <span className="text-terracotta" aria-hidden="true">*</span> Required field
            </p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Full Name
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Agency / Brokerage{" "}
                  <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Contact Email
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Mobile / WhatsApp{" "}
                  <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-[13px] font-medium text-ink">
                <input
                  type="checkbox"
                  checked={rules.notify_email}
                  onChange={(e) =>
                    setRules((prev) => ({
                      ...prev,
                      notify_email: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#C86D51]"
                />
                <span>Email notifications for new Introductions</span>
              </label>
              <label className="inline-flex items-center gap-2 text-[13px] font-medium text-ink">
                <input
                  type="checkbox"
                  checked={rules.notify_whatsapp}
                  onChange={(e) =>
                    setRules((prev) => ({
                      ...prev,
                      notify_whatsapp: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#C86D51]"
                />
                <span>WhatsApp notifications</span>
              </label>
            </div>
          </div>

          {/* Right: Capacity & Media Storage */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-[14px] border border-subtle bg-canvas p-4">
              <p className="font-display text-[16px] font-bold text-ink">
                {initialSettings.realtor.capacity_label}
              </p>
              <div className="mt-3 flex items-center justify-between text-[12.5px] font-semibold text-ink">
                <span>
                  {initialSettings.active_artifacts} /{" "}
                  {initialSettings.capacity_limit} Active Property Artifacts
                </span>
                <span className="text-secondary">{capacityPct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-ink transition-all"
                  style={{ width: `${capacityPct}%` }}
                />
              </div>
              <p className="mt-2 text-[12px] text-secondary">
                Active Artifacts: {initialSettings.active_artifacts} · Available
                Slots: {remainingSlots} · Upgrading unlocks Team Tier (up to 25
                Artifacts).
              </p>
              <Link
                href="/#evaluation-cohort"
                className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-terracotta hover:underline"
              >
                <span>Upgrade Tier Capacity</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-[14px] border border-subtle bg-canvas p-4">
              <div className="flex items-center justify-between text-[12.5px] font-semibold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="h-4 w-4 text-sage" aria-hidden="true" />
                  Media Storage Allocation
                </span>
                <span className="tabular-nums text-secondary">
                  {formatBytes(initialSettings.storage.used_bytes)} /{" "}
                  {formatBytes(initialSettings.storage.cap_bytes)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-sage transition-all"
                  style={{ width: `${Math.max(storagePct, 1)}%` }}
                />
              </div>
              <p className="mt-2 text-[12px] text-secondary">
                Photos ≤ {Math.round(initialSettings.storage.max_image_bytes / (1024 * 1024))} MB
                (auto-compressed to WebP, max {initialSettings.storage.max_photos_per_artifact} per artifact) ·
                Floorplans ≤ {Math.round(initialSettings.storage.max_floorplan_bytes / (1024 * 1024))} MB
                (max {initialSettings.storage.max_floorplans_per_artifact}).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Account Deletion (POPIA Right to Erasure) */}
      <section className="mt-6 rounded-[20px] border border-terracotta/25 bg-[#FDF8F6]/70 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">
              Delete Account
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-secondary">
              Permanently remove your realtor profile, all Property Artifacts,
              uploaded media, and Introductions in accordance with POPIA. This
              action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-terracotta/40 bg-surface px-4 text-[13px] font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-white"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete Account</span>
          </button>
        </div>
      </section>

      {/* Confirm Account Deletion Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
          onClick={() => !deletingAccount && setShowDeleteModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[19px] font-bold text-ink">
                Permanently delete account?
              </h2>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteModal(false)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-secondary">
              This will permanently erase{" "}
              <strong className="font-semibold text-ink">
                {initialSettings.realtor.email}
              </strong>
              , all Property Artifacts, uploaded photos and floorplans, and
              viewing Introductions. You will be signed out immediately.
            </p>
            {deleteError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-terracotta/30 bg-[#FDF8F6] px-3 py-2 text-[12.5px] font-medium text-terracotta"
              >
                {deleteError}
              </p>
            )}
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 rounded-[10px] border border-subtle bg-surface py-2.5 text-[13px] font-semibold text-ink hover:bg-surface-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="flex-1 rounded-[10px] bg-terracotta py-2.5 text-[13px] font-semibold text-white hover:bg-terracotta-hover disabled:opacity-60"
              >
                {deletingAccount
                  ? "Deleting..."
                  : "Permanently Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Time Window Modal */}
      {showAddWindow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Add time window"
          onClick={() => setShowAddWindow(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            <h2 className="font-display text-[18px] font-bold text-ink">
              Add Time Window
            </h2>
            <form onSubmit={handleAddWindow} className="mt-4 space-y-3">
              <select
                value={addDay}
                onChange={(e) => setAddDay(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-[13.5px] text-ink"
              >
                {DAYS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="time"
                  value={addStart}
                  onChange={(e) => setAddStart(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-[13.5px] text-ink"
                />
                <input
                  type="time"
                  value={addEnd}
                  onChange={(e) => setAddEnd(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-[13.5px] text-ink"
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddWindow(false)}
                  className="flex-1 rounded-[10px] border border-subtle py-2 text-[13px] font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-[10px] bg-terracotta py-2 text-[13px] font-semibold text-white"
                >
                  Add Window
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
