"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw, Trash2, X } from "lucide-react";
import type { BuyerSettingsPayload } from "@/lib/buyerTypes";

export function BuyerSettingsClient({
  initialSettings,
}: {
  initialSettings: BuyerSettingsPayload;
}) {
  const router = useRouter();
  const initial = initialSettings.buyer;

  const [suburbs, setSuburbs] = useState<string[]>(initial.preferred_suburbs);
  const [suburbDraft, setSuburbDraft] = useState("");
  const [budgetMin, setBudgetMin] = useState(
    initial.budget_min_zar ? String(initial.budget_min_zar) : ""
  );
  const [budgetMax, setBudgetMax] = useState(
    initial.budget_max_zar ? String(initial.budget_max_zar) : ""
  );
  const [minBeds, setMinBeds] = useState(initial.min_beds);
  const [minBaths, setMinBaths] = useState(initial.min_baths);
  const [nonNegs, setNonNegs] = useState<string[]>(initial.non_negotiables);
  const [nonNegDraft, setNonNegDraft] = useState("");

  const [fullName, setFullName] = useState(initial.full_name);
  const [email, setEmail] = useState(initial.email);
  const [phone, setPhone] = useState(initial.phone);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(initial.notify_whatsapp);
  const [notifyEmail, setNotifyEmail] = useState(initial.notify_email);
  const [notifySms, setNotifySms] = useState(initial.notify_sms);

  const [convCount, setConvCount] = useState(initialSettings.conversation_count);
  const [saving, setSaving] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const saveSettings = async (
    payload: Record<string, unknown>,
    label: string,
    key: string
  ) => {
    setSaving(key);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/buyer/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not save changes.");
        return;
      }
      setNotice(label);
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(null);
    }
  };

  const handleClearHistory = async () => {
    setSaving("history");
    setError(null);
    const res = await fetch("/api/buyer/conversations", { method: "DELETE" });
    if (res.ok) {
      setConvCount(0);
      setNotice("Chat history cleared. Saved viewings were not affected.");
    }
    setSaving(null);
  };

  const handleResetMemory = async () => {
    setSaving("memory");
    setError(null);
    const res = await fetch("/api/buyer/settings/reset-memory", {
      method: "POST",
    });
    if (res.ok) {
      setSuburbs([]);
      setBudgetMin("");
      setBudgetMax("");
      setMinBeds(1);
      setMinBaths(1);
      setNonNegs([]);
      setNotice("Thenjiwe's saved preferences have been reset.");
    }
    setSaving(null);
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/buyer/account", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not delete account.");
        return;
      }
      router.push("/buyer/login");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
          Buyer Dashboard / Preferences &amp; Profile
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold tracking-[-0.025em] text-[#F4F4F5] sm:text-[32px]">
          Preferences &amp; Profile
        </h1>
        <p className="mt-1 text-[13.5px] text-[#A1A1AA]">
          Manage what Thenjiwe remembers about your search priorities, contact
          preferences, and non-negotiables.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-[10px] border border-[#C86D51] bg-[#C86D51] px-4 py-2.5 text-[13px] font-medium text-white"
        >
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded-[10px] border border-[#3D5A4C] bg-[#3D5A4C] px-4 py-2.5 text-[13px] font-medium text-white">
          {notice}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Living Profile + Memory Controls */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-bold text-[#F4F4F5]">
              Living Profile
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#A1A1AA]">
              Thenjiwe&apos;s Search Grounding
            </p>

            {/* Preferred Suburbs */}
            <div className="mt-5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                Preferred Suburbs
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {suburbs.map((sub) => (
                  <span
                    key={sub}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2A2E] bg-[#1F1F22] px-3 py-1 text-[12.5px] text-[#F4F4F5]"
                  >
                    <span>{sub}</span>
                    <button
                      type="button"
                      onClick={() => setSuburbs((p) => p.filter((x) => x !== sub))}
                      aria-label={`Remove ${sub}`}
                      className="text-[#71717A] hover:text-[#F4F4F5]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = suburbDraft.trim();
                  if (!v || suburbs.includes(v)) return;
                  setSuburbs((p) => [...p, v]);
                  setSuburbDraft("");
                }}
                className="mt-2.5 flex gap-2"
              >
                <input
                  value={suburbDraft}
                  onChange={(e) => setSuburbDraft(e.target.value)}
                  placeholder="+ Add suburb (e.g. Parkhurst, Johannesburg)"
                  className="h-9 flex-1 rounded-full border border-[#2A2A2E] bg-[#111113] px-3.5 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[12.5px]"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#2A2A2E] bg-[#1F1F22] px-3.5 text-[12px] font-semibold text-[#F4F4F5] hover:border-[#C86D51]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </form>
            </div>

            {/* Budget Range */}
            <div className="mt-5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                Budget Range (ZAR)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min="0"
                  value={budgetMin}
                  onChange={(e) => setBudgetMin(e.target.value)}
                  placeholder="Min (e.g. 1800000)"
                  className="h-10 rounded-[10px] border border-[#2A2A2E] bg-[#111113] px-3 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[13.5px]"
                />
                <input
                  type="number"
                  min="0"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(e.target.value)}
                  placeholder="Max (e.g. 3200000)"
                  className="h-10 rounded-[10px] border border-[#2A2A2E] bg-[#111113] px-3 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[13.5px]"
                />
              </div>
            </div>

            {/* Min Beds & Baths */}
            <div className="mt-5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                Minimum Bedrooms &amp; Bathrooms
              </p>
              <div className="mt-2 flex flex-wrap gap-4">
                <div className="flex rounded-[10px] border border-[#2A2A2E] bg-[#111113] p-0.5">
                  {[1, 2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMinBeds(n)}
                      className={`rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        minBeds === n
                          ? "border border-[#C86D51] bg-[#C86D51] text-white"
                          : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                      }`}
                    >
                      {n === 4 ? "4+ Beds" : `${n} ${n === 1 ? "Bed" : "Beds"}`}
                    </button>
                  ))}
                </div>
                <div className="flex rounded-[10px] border border-[#2A2A2E] bg-[#111113] p-0.5">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMinBaths(n)}
                      className={`rounded-[8px] px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        minBaths === n
                          ? "border border-[#C86D51] bg-[#C86D51] text-white"
                          : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                      }`}
                    >
                      {n === 3 ? "3+ Baths" : `${n} ${n === 1 ? "Bath" : "Baths"}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Non-Negotiables */}
            <div className="mt-5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                Non-Negotiables &amp; Priorities
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {nonNegs.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C86D51] bg-[#C86D51] px-3 py-1 text-[12px] font-semibold text-white"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => setNonNegs((p) => p.filter((x) => x !== tag))}
                      aria-label={`Remove ${tag}`}
                      className="text-white/90 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = nonNegDraft.trim();
                  if (!v || nonNegs.includes(v)) return;
                  setNonNegs((p) => [...p, v]);
                  setNonNegDraft("");
                }}
                className="mt-2.5 flex gap-2"
              >
                <input
                  value={nonNegDraft}
                  onChange={(e) => setNonNegDraft(e.target.value)}
                  placeholder="+ Add priority (e.g. Pet-friendly, South-facing bath)"
                  className="h-9 flex-1 rounded-full border border-[#2A2A2E] bg-[#111113] px-3.5 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[12.5px]"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#2A2A2E] bg-[#1F1F22] px-3.5 text-[12px] font-semibold text-[#F4F4F5] hover:border-[#C86D51]"
                >
                  Add
                </button>
              </form>
            </div>

            <div className="mt-6 flex justify-end border-t border-[#26262A] pt-4">
              <button
                type="button"
                disabled={saving === "living"}
                onClick={() =>
                  void saveSettings(
                    {
                      preferred_suburbs: suburbs,
                      budget_min_zar: budgetMin ? Number(budgetMin) : null,
                      budget_max_zar: budgetMax ? Number(budgetMax) : null,
                      min_beds: minBeds,
                      min_baths: minBaths,
                      non_negotiables: nonNegs,
                    },
                    "Living Profile saved.",
                    "living"
                  )
                }
                className="rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-5 py-2.5 text-[13px] font-semibold text-[#F4F4F5] hover:border-[#C86D51] disabled:opacity-60"
              >
                {saving === "living" ? "Saving..." : "Save Living Profile"}
              </button>
            </div>
          </section>

          {/* Saved Conversations & Memory */}
          <section className="rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-bold text-[#F4F4F5]">
              Saved Conversations &amp; Memory
            </h2>
            <p className="mt-1 text-[13px] text-[#A1A1AA]">
              Thenjiwe remembers {convCount} saved search{" "}
              {convCount === 1 ? "conversation" : "conversations"}. Resetting
              deletes context and preferences history; booked viewings stay intact.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saving === "history"}
                onClick={handleClearHistory}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-4 text-[12.5px] font-semibold text-[#F4F4F5] hover:border-[#C86D51] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Chat History</span>
              </button>
              <button
                type="button"
                disabled={saving === "memory"}
                onClick={handleResetMemory}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-4 text-[12.5px] font-semibold text-[#F4F4F5] hover:border-[#C86D51] hover:bg-[#C86D51] hover:text-white disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Thenjiwe&apos;s Memory</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Contact, Early Access Status, Delete Account */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-5 sm:p-6">
            <h2 className="font-display text-[18px] font-bold text-[#F4F4F5]">
              Contact &amp; Notifications
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#A1A1AA]">
              How Thenjiwe reaches you for viewing confirmations.
            </p>
            <p className="mt-3 text-[11px] text-[#71717A]">
              <span className="text-[#C86D51]" aria-hidden="true">*</span> Required field
            </p>

            <div className="mt-2 space-y-3.5">
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#F4F4F5]">
                  Full Name
                  <span className="text-[#C86D51]" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#2A2A2E] bg-[#111113] px-3 text-base text-[#F4F4F5] focus:border-[#C86D51] focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#F4F4F5]">
                  Email Address
                  <span className="text-[#C86D51]" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#2A2A2E] bg-[#111113] px-3 text-base text-[#F4F4F5] focus:border-[#C86D51] focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#F4F4F5]">
                  Phone / WhatsApp{" "}
                  <span className="font-normal text-[#71717A]">(optional)</span>
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#2A2A2E] bg-[#111113] px-3 text-base text-[#F4F4F5] focus:border-[#C86D51] focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    label: "WhatsApp Alerts",
                    desc: "Instant viewing briefs & confirmations",
                    checked: notifyWhatsapp,
                    set: setNotifyWhatsapp,
                  },
                  {
                    label: "Email Notifications",
                    desc: "Summary & schedule updates",
                    checked: notifyEmail,
                    set: setNotifyEmail,
                  },
                  {
                    label: "SMS Backup Alerts",
                    desc: "Fallback viewing reminders",
                    checked: notifySms,
                    set: setNotifySms,
                  },
                ].map((toggle) => (
                  <label
                    key={toggle.label}
                    className="flex cursor-pointer items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-[#F4F4F5]">
                        {toggle.label}
                      </p>
                      <p className="text-[11.5px] text-[#71717A]">{toggle.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={toggle.checked}
                      onClick={() => toggle.set(!toggle.checked)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        toggle.checked ? "bg-[#C86D51]" : "bg-[#2A2A2E]"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          toggle.checked ? "translate-x-5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={saving === "contact"}
              onClick={() =>
                void saveSettings(
                  {
                    full_name: fullName.trim(),
                    email: email.trim(),
                    phone: phone.trim(),
                    notify_whatsapp: notifyWhatsapp,
                    notify_email: notifyEmail,
                    notify_sms: notifySms,
                  },
                  "Contact details updated.",
                  "contact"
                )
              }
              className="mt-5 h-10 w-full rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] text-[13px] font-semibold text-[#F4F4F5] hover:border-[#C86D51] disabled:opacity-60"
            >
              {saving === "contact" ? "Saving..." : "Update Contact Info"}
            </button>
          </section>

          <section className="rounded-[20px] border border-[#C86D51] bg-[#C86D51] p-5 text-white">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#FDECE6]">
              Early Access Status
            </p>
            <p className="mt-1.5 text-[14px] font-bold text-white">
              Evaluation Cohort — Buyer
            </p>
            <p className="mt-1 text-[12.5px] text-white">
              Thenjiwe Intelligence: Active &amp; Guided
            </p>
          </section>

          <section className="rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-5">
            <h2 className="font-display text-[16px] font-bold text-[#F4F4F5]">
              Delete Account
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#A1A1AA]">
              Permanently erase your buyer profile, conversations, shortlist,
              and viewing requests under POPIA.
            </p>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="mt-3.5 inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#C86D51] bg-[#1F1F22] px-4 text-[12.5px] font-semibold text-[#F4F4F5] hover:bg-[#C86D51] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete Account</span>
            </button>
          </section>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && setShowDeleteModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border border-[#2A2A2E] bg-[#161618] p-6 text-[#F4F4F5] shadow-2xl"
          >
            <h2 className="font-display text-[19px] font-bold">
              Permanently delete buyer account?
            </h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#A1A1AA]">
              This will remove <strong className="text-[#F4F4F5]">{email}</strong>,
              all saved searches, shortlisted homes, and viewing requests.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] py-2.5 text-[13px] font-semibold text-[#F4F4F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="flex-1 rounded-[10px] bg-[#C86D51] py-2.5 text-[13px] font-semibold text-white hover:bg-[#B55E44] disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
