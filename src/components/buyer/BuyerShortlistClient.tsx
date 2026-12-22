"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageSquare, Search, Trash2 } from "lucide-react";
import { BookViewingModal } from "./BookViewingModal";
import { formatZar, type SavedArtifact } from "@/lib/buyerTypes";

function viewingBadge(status: SavedArtifact["viewing_status"], slot: string | null) {
  if (status === "confirmed") {
    return {
      text: slot ? `Confirmed · ${slot}` : "Confirmed",
      cls: "bg-[#3D5A4C]/25 text-[#9BC1AE] border border-[#3D5A4C]/50",
    };
  }
  if (status === "pending") {
    return {
      text: "Pending Realtor Confirm",
      cls: "bg-[#C86D51]/18 text-[#E8A08A] border border-[#C86D51]/35",
    };
  }
  if (status === "rescheduled") {
    return {
      text: "Rescheduled",
      cls: "bg-[#27272A] text-[#E4E4E7] border border-[#3F3F46]",
    };
  }
  if (status === "completed") {
    return {
      text: "Completed",
      cls: "bg-[#27272A] text-[#A1A1AA] border border-[#3F3F46]",
    };
  }
  return {
    text: "Not Booked",
    cls: "bg-[#1F1F22] text-[#A1A1AA] border border-[#2A2A2E]",
  };
}

export function BuyerShortlistClient({
  initialSaved,
}: {
  initialSaved: SavedArtifact[];
}) {
  const [items, setItems] = useState<SavedArtifact[]>(initialSaved);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "score" | "price">("date");
  const [bookingItem, setBookingItem] = useState<SavedArtifact | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.suburb.toLowerCase().includes(q) ||
        item.match_reason.toLowerCase().includes(q)
      );
    });
    if (sortBy === "score") return [...list].sort((a, b) => b.match_score - a.match_score);
    if (sortBy === "price") return [...list].sort((a, b) => a.price_zar - b.price_zar);
    return list;
  }, [items, search, sortBy]);

  const handleRemove = async (artifactId: string) => {
    const res = await fetch(
      `/api/buyer/shortlist/${encodeURIComponent(artifactId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.artifact_id !== artifactId));
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
            BUYER WORKSPACE · MY MATCHES
          </p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold tracking-[-0.025em] text-[#F4F4F5] sm:text-[32px]">
            Saved &amp; Shortlist
          </h1>
          <p className="mt-1 text-[13.5px] text-[#A1A1AA]">
            Homes curated by Thenjiwe based on your stated needs. Book viewings
            or ask follow-up questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "date" | "score" | "price")}
            aria-label="Sort saved properties"
            className="h-9 rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3 text-[12.5px] font-medium text-[#E4E4E7] focus:border-[#C86D51] focus:outline-none"
          >
            <option value="date">Sort by: Match Date</option>
            <option value="score">Sort by: Match Score</option>
            <option value="price">Sort by: Price (Low → High)</option>
          </select>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved homes..."
              className="h-9 w-48 rounded-[10px] border border-[#2A2A2E] bg-[#161618] pl-8 pr-3 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[12.5px]"
            />
          </div>

          <span className="rounded-full border border-[#2A2A2E] bg-[#161618] px-3 py-1 text-[12px] font-medium text-[#A1A1AA]">
            {items.length} saved {items.length === 1 ? "home" : "homes"}
          </span>
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-[20px] border border-[#2A2A2E] bg-[#161618] px-6 py-16 text-center">
          <p className="text-[14.5px] text-[#A1A1AA]">
            No shortlisted homes yet. Ask Thenjiwe to match properties and save
            your favourites with full context.
          </p>
          <Link
            href="/buyer"
            className="mt-5 inline-flex rounded-[10px] bg-[#C86D51] px-5 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#B55E44]"
          >
            Go to Discover →
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-[18px] border border-[#2A2A2E] bg-[#161618]"
              >
                <div className="relative h-48 w-full overflow-hidden bg-[#1F1F22]">
                  {item.priority_asset_url ? (
                    <img
                      src={item.priority_asset_url}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[12px] text-[#71717A]">
                      No room preview
                    </div>
                  )}
                  <span className="absolute bottom-3 left-3 rounded-full bg-[#C86D51] px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-white">
                    {item.match_score}% MATCH
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRemove(item.artifact_id)}
                    aria-label={`Remove ${item.title} from shortlist`}
                    className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-[#E4E4E7] hover:text-[#E8A08A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h2 className="font-display text-[18px] font-bold text-[#F4F4F5]">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[#A1A1AA] tabular-nums">
                      {item.suburb} · {formatZar(item.price_zar)}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#71717A] tabular-nums">
                      {item.beds} Beds · {item.baths} Baths
                      {item.size_sqm ? ` · ${item.size_sqm} m²` : ""}
                    </p>

                    <div className="mt-3 rounded-[10px] border border-[#C86D51]/25 bg-[#C86D51]/8 px-3 py-2.5 text-[12px] leading-relaxed text-[#E4E4E7]">
                      <span className="inline-flex items-start gap-1.5">
                        <MessageSquare
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C86D51]"
                          aria-hidden="true"
                        />
                        <span>{item.match_reason}</span>
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <Link
                      href={`/buyer?artifact=${encodeURIComponent(item.artifact_id)}`}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-3 text-[12.5px] font-semibold text-[#F4F4F5] hover:border-[#C86D51]/50"
                    >
                      Ask Thenjiwe
                    </Link>
                    <button
                      type="button"
                      onClick={() => setBookingItem(item)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-[10px] bg-[#C86D51] px-3 text-[12.5px] font-semibold text-white hover:bg-[#B55E44]"
                    >
                      <span>Book Viewing</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Compare Shortlist Table */}
          <section className="mt-8 overflow-hidden rounded-[18px] border border-[#2A2A2E] bg-[#161618]">
            <div className="border-b border-[#26262A] px-5 py-3.5">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA]">
                Compare Shortlist
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="border-b border-[#26262A] text-[12px] text-[#71717A]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Property</th>
                    <th className="px-4 py-3 font-medium">Price</th>
                    <th className="px-4 py-3 font-medium">Floor Size</th>
                    <th className="px-4 py-3 font-medium">Key Highlights</th>
                    <th className="px-5 py-3 font-medium">Viewing Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26262A]">
                  {filtered.slice(0, 3).map((item) => {
                    const badge = viewingBadge(item.viewing_status, item.viewing_slot);
                    return (
                      <tr key={`cmp-${item.id}`} className="text-[#E4E4E7]">
                        <td className="px-5 py-3.5 font-semibold text-[#F4F4F5]">
                          {item.title}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {formatZar(item.price_zar)}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {item.size_sqm ? `${item.size_sqm} m²` : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-[#A1A1AA]">
                          {item.highlight_tags.slice(0, 3).join(", ") || item.suburb}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                          >
                            {badge.text}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {bookingItem && (
        <BookViewingModal
          artifactId={bookingItem.artifact_id}
          artifactTitle={`${bookingItem.title} — ${bookingItem.suburb}`}
          defaultDesire={bookingItem.match_reason}
          priorityFeatures={bookingItem.highlight_tags}
          onClose={() => setBookingItem(null)}
          onBooked={(slot) => {
            setItems((prev) =>
              prev.map((i) =>
                i.artifact_id === bookingItem.artifact_id
                  ? { ...i, viewing_status: "pending", viewing_slot: slot }
                  : i
              )
            );
          }}
        />
      )}
    </div>
  );
}
