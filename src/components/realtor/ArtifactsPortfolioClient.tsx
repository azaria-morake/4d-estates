"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  formatZar,
  type ArtifactDetail,
  type ArtifactStatus,
  type ArtifactSummary,
  type RealtorProfile,
} from "@/lib/realtorTypes";

type StatusFilter = "all" | ArtifactStatus;

function artifactStatusBadge(status: ArtifactStatus) {
  if (status === "live") {
    return { label: "Live in Thenjiwe", cls: "bg-sage text-white" };
  }
  if (status === "co_tagging") {
    return { label: "Co-Tagging", cls: "bg-[#F9EAE4] text-terracotta" };
  }
  if (status === "archived") {
    return { label: "Archived", cls: "bg-surface-muted text-secondary" };
  }
  return { label: "Draft", cls: "bg-surface-muted text-ink" };
}

export function ArtifactsPortfolioClient({
  initialArtifacts,
  realtor,
  introductionsCount,
}: {
  initialArtifacts: ArtifactSummary[];
  realtor: RealtorProfile;
  introductionsCount: number;
}) {
  const router = useRouter();
  const [artifacts, setArtifacts] = useState<ArtifactSummary[]>(initialArtifacts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [previewDetail, setPreviewDetail] = useState<ArtifactDetail | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create Artifact form
  const [title, setTitle] = useState("");
  const [suburb, setSuburb] = useState("");
  const [internalAddress, setInternalAddress] = useState("");
  const [priceZar, setPriceZar] = useState("");
  const [beds, setBeds] = useState("2");
  const [baths, setBaths] = useState("2");
  const [sizeSqm, setSizeSqm] = useState("");
  const [creating, setCreating] = useState(false);

  const liveCount = artifacts.filter((a) => a.status === "live").length;
  const activeCount = artifacts.filter((a) => a.status !== "archived").length;
  const avgReadiness = useMemo(() => {
    const withAssets = artifacts.filter((a) => a.total_assets > 0);
    if (withAssets.length === 0) return 0;
    const sum = withAssets.reduce(
      (acc, a) => acc + Math.round((a.confirmed_assets / a.total_assets) * 100),
      0
    );
    return Math.round(sum / withAssets.length);
  }, [artifacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return artifacts.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.suburb.toLowerCase().includes(q) ||
        a.highlight_tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [artifacts, search, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedPrice = Number(priceZar.replace(/[^\d.]/g, ""));
    if (!title.trim() || !suburb.trim() || !parsedPrice || parsedPrice <= 0) {
      setError("Please fill in title, suburb, and a valid ZAR price.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/realtor/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          suburb: suburb.trim(),
          internal_address: internalAddress.trim(),
          price_zar: parsedPrice,
          beds: Number(beds) || 0,
          baths: Number(baths) || 0,
          size_sqm: sizeSqm ? Number(sizeSqm) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not create Property Artifact.");
        return;
      }
      setShowCreateModal(false);
      router.push(`/dashboard/studio/${data.id}`);
    } catch {
      setError("Network error while creating Property Artifact.");
    } finally {
      setCreating(false);
    }
  };

  const handlePreview = async (artifactId: string) => {
    setLoadingPreview(true);
    try {
      const res = await fetch(`/api/realtor/artifacts/${artifactId}`);
      if (res.ok) {
        const data = (await res.json()) as ArtifactDetail;
        setPreviewDetail(data);
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleToggleArchive = async (artifact: ArtifactSummary) => {
    const nextStatus: ArtifactStatus =
      artifact.status === "archived" ? "draft" : "archived";
    const res = await fetch(`/api/realtor/artifacts/${artifact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const updated = (await res.json()) as ArtifactSummary;
      setArtifacts((prev) =>
        prev.map((a) => (a.id === artifact.id ? updated : a))
      );
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Dashboard / Portfolio
          </p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold tracking-[-0.025em] text-ink sm:text-[32px]">
            Property Artifacts
          </h1>
          <p className="mt-1 text-[13.5px] text-secondary">
            Manage your portfolio artifacts published to Thenjiwe ·{" "}
            {activeCount} Active Artifacts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-[220px] sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search artifacts, tags..."
              className="h-10 w-full rounded-[10px] border border-subtle bg-surface pl-9 pr-3 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[13px]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter artifacts by status"
            className="h-10 rounded-[10px] border border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-terracotta focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="live">Live in Thenjiwe</option>
            <option value="co_tagging">Co-Tagging</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowCreateModal(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-ink px-4 text-[13px] font-semibold text-white transition-colors hover:bg-ink/90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Artifact</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 rounded-[16px] border border-subtle bg-surface p-4 lg:grid-cols-4 lg:divide-x lg:divide-subtle">
        <div className="lg:px-4 first:lg:pl-2">
          <span className="font-display text-[22px] font-extrabold text-ink">
            {liveCount}
          </span>
          <span className="ml-2 text-[12.5px] text-secondary">
            Published Artifacts
          </span>
        </div>
        <div className="lg:px-4">
          <span className="font-display text-[22px] font-extrabold text-ink">
            {avgReadiness}%
          </span>
          <span className="ml-2 text-[12.5px] text-secondary">
            Average Match Readiness
          </span>
        </div>
        <div className="lg:px-4">
          <span className="font-display text-[22px] font-extrabold text-ink">
            {introductionsCount}
          </span>
          <span className="ml-2 text-[12.5px] text-secondary">
            Active Introductions
          </span>
        </div>
        <div className="lg:px-4">
          <span className="text-[12.5px] font-semibold text-ink">
            Capacity: {activeCount} / {realtor.capacity_limit} Units
          </span>
          <span className="ml-1.5 text-[12px] text-secondary">
            ({realtor.capacity_tier.charAt(0).toUpperCase() + realtor.capacity_tier.slice(1)} Tier)
          </span>
        </div>
      </div>

      {/* Portfolio Card Grid */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((artifact) => {
          const badge = artifactStatusBadge(artifact.status);
          const readinessPct =
            artifact.total_assets > 0
              ? Math.round(
                  (artifact.confirmed_assets / artifact.total_assets) * 100
                )
              : 0;
          return (
            <article
              key={artifact.id}
              className="flex flex-col overflow-hidden rounded-[18px] border border-subtle bg-surface shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)]"
            >
              {/* Card Top Status & Readiness */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                >
                  {badge.label}
                </span>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-secondary">
                  {readinessPct === 100 && artifact.total_assets > 0 && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-terracotta"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {artifact.confirmed_assets}/{artifact.total_assets} assets ·{" "}
                    {readinessPct}%
                  </span>
                </span>
              </div>

              {/* Cover */}
              <div className="relative h-44 w-full overflow-hidden bg-surface-muted">
                {artifact.cover_url ? (
                  <img
                    src={artifact.cover_url}
                    alt={artifact.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[12.5px] text-muted">
                    Upload photos in Studio
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h2 className="font-display text-[17px] font-bold leading-snug text-ink">
                    {artifact.title}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-secondary">
                    {artifact.suburb}
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted tabular-nums">
                    {artifact.beds} Beds · {artifact.baths} Baths
                    {artifact.size_sqm ? ` · ${artifact.size_sqm} m²` : ""}
                  </p>

                  {artifact.highlight_tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {artifact.highlight_tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-subtle bg-canvas px-2 py-0.5 text-[11px] font-medium text-secondary"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="mt-3.5 font-display text-[19px] font-extrabold text-ink tabular-nums">
                    {formatZar(artifact.price_zar)}
                  </p>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-subtle/70">
                  <Link
                    href={`/dashboard/studio/${artifact.id}`}
                    className={`inline-flex h-8 flex-1 items-center justify-center rounded-[8px] px-3 text-[12px] font-semibold transition-colors ${
                      artifact.status === "co_tagging" || artifact.status === "draft"
                        ? "bg-ink text-white hover:bg-ink/90"
                        : "border border-subtle bg-surface text-ink hover:bg-surface-muted"
                    }`}
                  >
                    {artifact.status === "co_tagging"
                      ? "Complete Co-Tagging"
                      : "Edit Co-Tags"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handlePreview(artifact.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-subtle bg-surface px-2.5 text-[12px] font-medium text-ink hover:bg-surface-muted"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(artifact)}
                    className="inline-flex h-8 items-center rounded-[8px] border border-subtle bg-surface px-2.5 text-[12px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
                  >
                    {artifact.status === "archived" ? "Restore" : "Archive"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Artifact Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="New Property Artifact"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[20px] font-bold text-ink">
                New Property Artifact
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-[13px] text-secondary">
              Enter the basics first, then upload photos and floorplans in the
              Artifact Studio.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <p className="text-[11.5px] text-muted">
                <span className="text-terracotta" aria-hidden="true">*</span> Required field
              </p>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Artifact Title
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sunlit Courtyard Home"
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Suburb &amp; City
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    required
                    value={suburb}
                    onChange={(e) => setSuburb(e.target.value)}
                    placeholder="e.g. Parkhurst, Johannesburg"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Price (ZAR)
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    required
                    value={priceZar}
                    onChange={(e) => setPriceZar(e.target.value)}
                    placeholder="e.g. 2850000"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Internal Street Address{" "}
                  <span className="font-normal text-muted">
                    (optional — kept private until viewing confirmed)
                  </span>
                </label>
                <input
                  value={internalAddress}
                  onChange={(e) => setInternalAddress(e.target.value)}
                  placeholder="e.g. 14 Maple Road, Oakdale"
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Beds
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={beds}
                    onChange={(e) => setBeds(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Baths
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={baths}
                    onChange={(e) => setBaths(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Size (m²)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={sizeSqm}
                    onChange={(e) => setSizeSqm(e.target.value)}
                    placeholder="112"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              </div>

              {error && (
                <p className="text-[12.5px] font-medium text-terracotta">
                  {error}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 rounded-[10px] border border-subtle bg-surface py-2.5 text-[13.5px] font-semibold text-ink hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 rounded-[10px] bg-terracotta py-2.5 text-[13.5px] font-semibold text-white hover:bg-terracotta-hover disabled:opacity-60"
                >
                  {creating ? "Creating..." : "Create & Open Studio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview as Thenjiwe Modal */}
      {(previewDetail || loadingPreview) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Preview as Thenjiwe"
          onClick={() => setPreviewDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            {loadingPreview && !previewDetail ? (
              <p className="py-10 text-center text-[13.5px] text-secondary">
                Loading semantic preview...
              </p>
            ) : (
              previewDetail && (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10.5px] font-semibold uppercase tracking-widest text-terracotta">
                        PREVIEW AS THENJIWE
                      </p>
                      <h2 className="mt-1 font-display text-[20px] font-bold text-ink">
                        {previewDetail.title}
                      </h2>
                      <p className="text-[13px] text-secondary">
                        {previewDetail.suburb} · {formatZar(previewDetail.price_zar)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewDetail(null)}
                      aria-label="Close preview"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-5 space-y-3">
                    {previewDetail.assets.length === 0 ? (
                      <p className="text-[13px] text-secondary">
                        No assets uploaded yet.
                      </p>
                    ) : (
                      previewDetail.assets.map((asset) => (
                        <div
                          key={asset.id}
                          className="rounded-[12px] border border-subtle bg-canvas p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                              {asset.room_category.replace("_", " ")}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                asset.is_confirmed
                                  ? "text-sage"
                                  : "text-terracotta"
                              }`}
                            >
                              {asset.is_confirmed
                                ? "Confirmed for matching"
                                : "Pending review"}
                            </span>
                          </div>
                          {asset.natural_description && (
                            <p className="mt-1.5 text-[13px] leading-relaxed text-secondary">
                              {asset.natural_description}
                            </p>
                          )}
                          {(asset.confirmed_tags.length > 0 ||
                            asset.ai_suggested_tags.length > 0) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {(asset.confirmed_tags.length > 0
                                ? asset.confirmed_tags
                                : asset.ai_suggested_tags
                              ).map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-subtle bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
