"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  formatBytes,
  MEDIA_LIMITS,
  ROOM_CATEGORY_OPTIONS,
  type ArtifactAsset,
  type ArtifactDetail,
} from "@/lib/realtorTypes";

export function ArtifactStudioClient({
  initialArtifact,
}: {
  initialArtifact: ArtifactDetail;
}) {
  const [artifact, setArtifact] = useState<ArtifactDetail>(initialArtifact);
  const [activeAssetId, setActiveAssetId] = useState<string | null>(
    initialArtifact.assets[0]?.id || null
  );
  const [tagDraft, setTagDraft] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(
    initialArtifact.rights_confirmed
  );

  // Panels / modals
  const [showUploadModal, setShowUploadModal] = useState(
    initialArtifact.assets.length === 0
  );
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadType, setUploadType] = useState<"image" | "floorplan">("image");
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [textSpecTitle, setTextSpecTitle] = useState("");
  const [textSpecBody, setTextSpecBody] = useState("");

  // Raw details form
  const [editTitle, setEditTitle] = useState(initialArtifact.title);
  const [editSuburb, setEditSuburb] = useState(initialArtifact.suburb);
  const [editAddress, setEditAddress] = useState(
    initialArtifact.internal_address
  );
  const [editPrice, setEditPrice] = useState(String(initialArtifact.price_zar));
  const [editBeds, setEditBeds] = useState(String(initialArtifact.beds));
  const [editBaths, setEditBaths] = useState(String(initialArtifact.baths));
  const [editSize, setEditSize] = useState(
    initialArtifact.size_sqm ? String(initialArtifact.size_sqm) : ""
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeAsset = useMemo(
    () => artifact.assets.find((a) => a.id === activeAssetId) || artifact.assets[0] || null,
    [artifact.assets, activeAssetId]
  );
  const activeIndex = activeAsset
    ? artifact.assets.findIndex((a) => a.id === activeAsset.id)
    : -1;

  const photoCount = artifact.assets.filter((a) => a.asset_type === "image").length;
  const floorplanCount = artifact.assets.filter(
    (a) => a.asset_type === "floorplan"
  ).length;
  const confirmedCount = artifact.assets.filter((a) => a.is_confirmed).length;

  const refreshArtifact = async () => {
    const res = await fetch(`/api/realtor/artifacts/${artifact.id}`);
    if (res.ok) {
      const fresh = (await res.json()) as ArtifactDetail;
      setArtifact(fresh);
      setRightsConfirmed(fresh.rights_confirmed);
      return fresh;
    }
    return null;
  };

  const patchAssetLocal = (updated: ArtifactAsset) => {
    setArtifact((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === updated.id ? updated : a)),
      confirmed_assets: prev.assets.map((a) =>
        a.id === updated.id ? updated : a
      ).filter((a) => a.is_confirmed).length,
    }));
  };

  const validateAndUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setNotice(null);

    const files = Array.from(fileList);
    setUploading(true);
    let lastUploadedId: string | null = null;
    try {
      for (const file of files) {
        const lower = file.name.toLowerCase();
        const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
        const effectiveType = isPdf ? "floorplan" : uploadType;
        const maxBytes =
          effectiveType === "image"
            ? MEDIA_LIMITS.maxImageBytes
            : MEDIA_LIMITS.maxFloorplanBytes;

        if (file.type.startsWith("video/")) {
          setError(`"${file.name}" rejected: videos are not supported in v1. Upload photos (≤ 8 MB) or floorplans (≤ 5 MB).`);
          continue;
        }
        if (file.size > maxBytes) {
          const limitMb = Math.round(maxBytes / (1024 * 1024));
          setError(`"${file.name}" exceeds the ${limitMb} MB ${effectiveType} limit.`);
          continue;
        }
        if (
          effectiveType === "image" &&
          photoCount >= MEDIA_LIMITS.maxPhotosPerArtifact
        ) {
          setError(`Maximum of ${MEDIA_LIMITS.maxPhotosPerArtifact} photos per Property Artifact reached.`);
          break;
        }
        if (
          effectiveType === "floorplan" &&
          floorplanCount >= MEDIA_LIMITS.maxFloorplansPerArtifact
        ) {
          setError(`Maximum of ${MEDIA_LIMITS.maxFloorplansPerArtifact} floorplans per Property Artifact reached.`);
          break;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("asset_type", effectiveType);
        formData.append("auto_co_tag", "true");

        const res = await fetch(
          `/api/realtor/artifacts/${artifact.id}/assets`,
          {
            method: "POST",
            body: formData,
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.detail || `Failed to upload "${file.name}".`);
          continue;
        }
        lastUploadedId = (data as ArtifactAsset).id;
      }

      const fresh = await refreshArtifact();
      if (lastUploadedId) {
        setActiveAssetId(lastUploadedId);
        setShowUploadModal(false);
        setNotice("Uploaded and analyzed with Thenjiwe AI.");
      } else if (fresh && fresh.assets.length > 0 && !activeAssetId) {
        setActiveAssetId(fresh.assets[0].id);
      }
    } catch {
      setError("Network error while uploading asset.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddTextSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textSpecTitle.trim() || textSpecBody.trim().length < 5) {
      setError("Please add a title and at least a short note for the text spec.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/realtor/artifacts/${artifact.id}/assets/text-spec`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: textSpecTitle.trim(),
            raw_text: textSpecBody.trim(),
            room_category: "text_spec",
            auto_co_tag: true,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not add text spec.");
        return;
      }
      setTextSpecTitle("");
      setTextSpecBody("");
      await refreshArtifact();
      setActiveAssetId(data.id);
      setShowUploadModal(false);
      setNotice("Text spec added and analyzed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveTag = async (tag: string) => {
    if (!activeAsset) return;
    const baseTags =
      activeAsset.confirmed_tags.length > 0
        ? activeAsset.confirmed_tags
        : activeAsset.ai_suggested_tags;
    const nextTags = baseTags.filter((t) => t !== tag);
    const res = await fetch(
      `/api/realtor/artifacts/${artifact.id}/assets/${activeAsset.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed_tags: nextTags }),
      }
    );
    if (res.ok) patchAssetLocal((await res.json()) as ArtifactAsset);
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAsset || !tagDraft.trim()) return;
    const baseTags =
      activeAsset.confirmed_tags.length > 0
        ? activeAsset.confirmed_tags
        : activeAsset.ai_suggested_tags;
    const nextTags = [...baseTags, tagDraft.trim()];
    setTagDraft("");
    const res = await fetch(
      `/api/realtor/artifacts/${artifact.id}/assets/${activeAsset.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed_tags: nextTags }),
      }
    );
    if (res.ok) patchAssetLocal((await res.json()) as ArtifactAsset);
  };

  const handleUpdateAssetField = async (fields: Partial<ArtifactAsset>) => {
    if (!activeAsset) return;
    patchAssetLocal({ ...activeAsset, ...fields });
    await fetch(
      `/api/realtor/artifacts/${artifact.id}/assets/${activeAsset.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      }
    );
  };

  const handleApproveAndAdvance = async () => {
    if (!activeAsset) return;
    setBusyAction("approve");
    setError(null);
    const tagsToSave =
      activeAsset.confirmed_tags.length > 0
        ? activeAsset.confirmed_tags
        : activeAsset.ai_suggested_tags;
    try {
      const res = await fetch(
        `/api/realtor/artifacts/${artifact.id}/assets/${activeAsset.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            room_category: activeAsset.room_category,
            confirmed_tags: tagsToSave,
            natural_description: activeAsset.natural_description,
            metrics_context: activeAsset.metrics_context,
            is_confirmed: true,
          }),
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as ArtifactAsset;
        patchAssetLocal(updated);
        const nextUnconfirmed = artifact.assets.find(
          (a) => a.id !== updated.id && !a.is_confirmed
        );
        if (nextUnconfirmed) {
          setActiveAssetId(nextUnconfirmed.id);
          setNotice("Semantic tags approved. Moved to next pending asset.");
        } else {
          setNotice("All assets reviewed! Ready to publish to Thenjiwe.");
        }
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRegenerateCoTags = async () => {
    if (!activeAsset) return;
    setBusyAction("cotag");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/artifacts/co-tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          artifactId: artifact.id,
          assetId: activeAsset.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.asset) {
        setError(data.error || data.detail || "Could not regenerate tags.");
        return;
      }
      patchAssetLocal(data.asset as ArtifactAsset);
      setNotice(
        data.fallback
          ? "Generated baseline suggestions (Gemini temporarily unavailable)."
          : "Suggestions refreshed with Thenjiwe AI."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    setBusyAction("delete");
    try {
      const res = await fetch(
        `/api/realtor/artifacts/${artifact.id}/assets/${assetId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const fresh = await refreshArtifact();
        if (fresh) {
          setActiveAssetId(fresh.assets[0]?.id || null);
        }
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("details");
    setError(null);
    try {
      const res = await fetch(`/api/realtor/artifacts/${artifact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          suburb: editSuburb.trim(),
          internal_address: editAddress.trim(),
          price_zar: Number(editPrice) || artifact.price_zar,
          beds: Number(editBeds) || 0,
          baths: Number(editBaths) || 0,
          size_sqm: editSize ? Number(editSize) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not update property details.");
        return;
      }
      setArtifact(data as ArtifactDetail);
      setShowDetailsModal(false);
      setNotice("Property details updated.");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    setBusyAction("publish");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/realtor/artifacts/${artifact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rights_confirmed: rightsConfirmed,
          status: "live",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.detail ||
            "Confirm media rights and approve at least one asset before publishing."
        );
        return;
      }
      setArtifact(data as ArtifactDetail);
      setNotice("Published! This Property Artifact is now Live in Thenjiwe.");
    } finally {
      setBusyAction(null);
    }
  };

  const displayedTags = activeAsset
    ? activeAsset.confirmed_tags.length > 0
      ? activeAsset.confirmed_tags
      : activeAsset.ai_suggested_tags
    : [];

  return (
    <div className="pb-24">
      {/* Studio Top Bar */}
      <div className="flex flex-col gap-3 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-secondary">
            <Link href="/dashboard/artifacts" className="hover:text-ink">
              Artifact Studio
            </Link>{" "}
            / Upload &amp; Co-Tagging /{" "}
            <span className="font-semibold text-ink">{artifact.title}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="rounded-full border border-subtle bg-surface px-3 py-1 text-[12px] font-medium text-secondary">
            {artifact.status === "live"
              ? "Live in Thenjiwe"
              : `Artifact Draft · ${artifact.assets.length} Assets`}
          </span>
          <button
            type="button"
            disabled={busyAction === "publish"}
            onClick={handlePublish}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-terracotta px-4 text-[13px] font-semibold text-white transition-colors hover:bg-terracotta-hover disabled:opacity-60"
          >
            <span>
              {busyAction === "publish"
                ? "Publishing..."
                : "Publish to Thenjiwe"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
      {notice && (
        <p className="mt-4 rounded-[10px] border border-sage/25 bg-sage/8 px-4 py-2.5 text-[13px] font-medium text-sage">
          {notice}
        </p>
      )}

      {/* Side-by-Side Co-Tagging Workspace */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Asset Preview + Bottom Thumbnail Rail */}
        <div className="rounded-[20px] border border-subtle bg-surface p-4 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
              {activeAsset
                ? `ASSET ${String(activeIndex + 1).padStart(2, "0")} OF ${String(
                    artifact.assets.length
                  ).padStart(2, "0")} — ${activeAsset.room_category
                    .replace("_", " ")
                    .toUpperCase()}`
                : "NO ASSETS UPLOADED"}
            </p>
            {activeAsset && (
              <span className="rounded-md border border-subtle bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-secondary">
                {activeAsset.asset_type === "text_spec"
                  ? "Text Spec"
                  : activeAsset.mime_type === "application/pdf"
                    ? `PDF · ${formatBytes(activeAsset.file_size_bytes)}`
                    : activeAsset.width && activeAsset.height
                      ? `${activeAsset.width}×${activeAsset.height} · ${formatBytes(
                          activeAsset.file_size_bytes
                        )}`
                      : activeAsset.filename}
              </span>
            )}
          </div>

          {/* Preview Stage */}
          <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-[14px] border border-subtle bg-canvas sm:min-h-[340px]">
            {!activeAsset ? (
              <div className="p-8 text-center">
                <Upload
                  className="mx-auto h-8 w-8 text-muted"
                  aria-hidden="true"
                />
                <p className="mt-3 text-[14px] font-semibold text-ink">
                  Upload photos, floorplans, or notes
                </p>
                <p className="mt-1 text-[12.5px] text-secondary">
                  Photos ≤ 8 MB (compressed to WebP) · Floorplans ≤ 5 MB
                </p>
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-terracotta px-4 py-2 text-[13px] font-semibold text-white hover:bg-terracotta-hover"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add Assets</span>
                </button>
              </div>
            ) : activeAsset.asset_type === "text_spec" ? (
              <div className="w-full max-w-md p-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase text-secondary">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeAsset.filename}
                </span>
                <p className="mt-4 whitespace-pre-line text-[14.5px] leading-relaxed text-ink">
                  {activeAsset.raw_text || activeAsset.natural_description}
                </p>
              </div>
            ) : activeAsset.mime_type === "application/pdf" ? (
              <div className="p-8 text-center">
                <FileText
                  className="mx-auto h-10 w-10 text-terracotta"
                  aria-hidden="true"
                />
                <p className="mt-3 text-[14px] font-semibold text-ink">
                  {activeAsset.filename}
                </p>
                <a
                  href={activeAsset.storage_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-terracotta hover:underline"
                >
                  Open PDF Floorplan →
                </a>
              </div>
            ) : (
              <img
                src={activeAsset.storage_url}
                alt={activeAsset.filename}
                className="h-full max-h-[400px] w-full object-cover"
              />
            )}
          </div>

          {/* Asset Thumbnail Rail */}
          <div className="mt-4 flex items-center gap-2.5 overflow-x-auto pb-1">
            {artifact.assets.map((asset, idx) => {
              const isSelected = activeAsset?.id === asset.id;
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setActiveAssetId(asset.id)}
                  className="group flex shrink-0 flex-col items-center gap-1 text-center"
                >
                  <div
                    className={`relative flex h-14 w-16 items-center justify-center overflow-hidden rounded-[10px] border-2 bg-surface-muted transition-colors ${
                      isSelected
                        ? "border-terracotta"
                        : "border-transparent hover:border-subtle"
                    }`}
                  >
                    {asset.asset_type === "text_spec" ||
                    asset.mime_type === "application/pdf" ? (
                      <FileText
                        className="h-5 w-5 text-secondary"
                        aria-hidden="true"
                      />
                    ) : (
                      <img
                        src={asset.storage_url}
                        alt={asset.filename}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute left-1 top-1 rounded bg-ink/75 px-1 text-[9px] font-semibold text-white">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {asset.is_confirmed && (
                      <span className="absolute bottom-1 right-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-sage text-white">
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <span
                    className={`max-w-[66px] truncate text-[10.5px] font-medium ${
                      isSelected ? "text-terracotta" : "text-secondary"
                    }`}
                  >
                    {asset.room_category.replace("_", " ")}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowUploadModal(true);
              }}
              className="flex shrink-0 flex-col items-center gap-1"
            >
              <span className="flex h-14 w-16 items-center justify-center rounded-[10px] border border-dashed border-subtle bg-canvas text-secondary transition-colors hover:border-terracotta hover:text-terracotta">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[10.5px] font-medium text-secondary">
                Add Assets
              </span>
            </button>
          </div>
        </div>

        {/* Right Column: Thenjiwe AI Co-Tagging Panel */}
        <div className="rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-subtle pb-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
              THENJIWE AI INGESTION AGENT
            </p>
            <span className="text-[11.5px] font-medium text-sage">
              {activeAsset?.is_confirmed
                ? "Confirmed"
                : activeAsset
                  ? "Multimodal Analysis Ready"
                  : "Waiting for assets"}
            </span>
          </div>

          {!activeAsset ? (
            <div className="py-16 text-center text-[13.5px] text-secondary">
              Select or upload an asset to inspect and approve its semantic tags.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Room Classification */}
              <div className="flex items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    Room Classification
                  </label>
                  <select
                    value={activeAsset.room_category}
                    onChange={(e) =>
                      handleUpdateAssetField({ room_category: e.target.value })
                    }
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-[13.5px] font-medium text-ink focus:border-terracotta focus:outline-none"
                  >
                    {ROOM_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Category: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={busyAction === "delete"}
                  onClick={() => handleDeleteAsset(activeAsset.id)}
                  aria-label="Delete this asset"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-subtle bg-canvas text-secondary transition-colors hover:border-terracotta/50 hover:text-terracotta"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Semantic Tags */}
              <div>
                <p className="mb-2 text-[12.5px] font-semibold text-ink">
                  Detected Semantic Attributes &amp; Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {displayedTags.map((tag, idx) => (
                    <span
                      key={`${tag}-${idx}`}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium ${
                        idx < 2
                          ? "bg-[#F9EAE4] text-ink"
                          : "bg-sage/12 text-ink"
                      }`}
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remove tag ${tag}`}
                        className="text-secondary hover:text-ink"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddTag} className="mt-2.5 flex gap-2">
                  <input
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    placeholder="+ Add custom persona tag..."
                    className="h-9 flex-1 rounded-full border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[12.5px]"
                  />
                  <button
                    type="submit"
                    disabled={!tagDraft.trim()}
                    className="h-9 rounded-full border border-subtle bg-surface px-3.5 text-[12px] font-semibold text-ink hover:bg-surface-muted disabled:opacity-45"
                  >
                    Add
                  </button>
                </form>
              </div>

              {/* Natural Semantic Description */}
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                  Natural Semantic Description (What Thenjiwe retrieves on)
                </label>
                <textarea
                  rows={3}
                  value={activeAsset.natural_description}
                  onChange={(e) =>
                    patchAssetLocal({
                      ...activeAsset,
                      natural_description: e.target.value,
                    })
                  }
                  onBlur={() =>
                    handleUpdateAssetField({
                      natural_description: activeAsset.natural_description,
                    })
                  }
                  className="w-full rounded-[12px] border border-subtle bg-canvas p-3 text-base leading-relaxed text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
                <p className="mt-1 text-[11.5px] text-muted">
                  Thenjiwe uses this to match qualitative buyer preferences like
                  &ldquo;terrazzo floor&rdquo; or &ldquo;morning light&rdquo;.
                </p>
              </div>

              {/* Property Metrics Translation */}
              <div className="rounded-[12px] border border-subtle bg-canvas/70 p-3">
                <p className="text-[12px] font-semibold text-ink">
                  Property Metrics Translation
                </p>
                <p className="mt-0.5 text-[12px] text-secondary">
                  {artifact.size_sqm ? `${artifact.size_sqm} m² total property` : "Dimensions optional"}{" "}
                  · {artifact.beds} Beds · {artifact.baths} Baths
                </p>
                <input
                  value={activeAsset.metrics_context}
                  onChange={(e) =>
                    patchAssetLocal({
                      ...activeAsset,
                      metrics_context: e.target.value,
                    })
                  }
                  onBlur={() =>
                    handleUpdateAssetField({
                      metrics_context: activeAsset.metrics_context,
                    })
                  }
                  placeholder="Translate numbers into lived-in buyer context..."
                  className="mt-2 h-9 w-full rounded-[8px] border border-subtle bg-surface px-2.5 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[12.5px]"
                />
              </div>

              {/* Bottom Studio Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(true)}
                  className="h-9 rounded-[10px] border border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-ink hover:bg-surface-muted"
                >
                  Edit Raw Details
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction === "approve"}
                    onClick={handleApproveAndAdvance}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-ink px-4 text-[12.5px] font-semibold text-white hover:bg-ink/90 disabled:opacity-60"
                  >
                    <span>
                      {busyAction === "approve"
                        ? "Saving..."
                        : "Approve Semantic Tags"}
                    </span>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === "cotag"}
                    onClick={handleRegenerateCoTags}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-subtle bg-surface px-3.5 text-[12.5px] font-semibold text-ink hover:bg-surface-muted disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        busyAction === "cotag" ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    />
                    <span>Regenerate Suggestions</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Footer Publish Bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-subtle bg-surface/95 px-4 py-3 backdrop-blur-md lg:left-[240px] lg:px-10">
        <div className="mx-auto flex max-w-[1220px] flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
            <span className="text-[12.5px] font-semibold text-ink">
              {confirmedCount} of {artifact.assets.length} assets confirmed
            </span>
            <label className="flex items-start gap-2 text-[11.5px] leading-snug text-secondary">
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  setRightsConfirmed(checked);
                  await fetch(`/api/realtor/artifacts/${artifact.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ rights_confirmed: checked }),
                  });
                }}
                className="mt-0.5 h-3.5 w-3.5 accent-[#C86D51]"
              />
              <span>
                I confirm I hold legal rights to publish all uploaded text and
                media as Property Artifacts.
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={busyAction === "publish"}
            onClick={handlePublish}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-terracotta px-4 text-[13px] font-semibold text-white hover:bg-terracotta-hover disabled:opacity-60"
          >
            <span>Publish to Thenjiwe</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Upload Assets Modal */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Upload Property Artifact assets"
          onClick={() => setShowUploadModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[19px] font-bold text-ink">
                Add Property Assets
              </h2>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                aria-label="Close upload modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setUploadType("image")}
                className={`flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold ${
                  uploadType === "image"
                    ? "border-terracotta bg-[#FDF8F6] text-terracotta"
                    : "border-subtle bg-canvas text-secondary"
                }`}
              >
                Room Photo ({photoCount}/{MEDIA_LIMITS.maxPhotosPerArtifact}) · ≤ 8 MB
              </button>
              <button
                type="button"
                onClick={() => setUploadType("floorplan")}
                className={`flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold ${
                  uploadType === "floorplan"
                    ? "border-terracotta bg-[#FDF8F6] text-terracotta"
                    : "border-subtle bg-canvas text-secondary"
                }`}
              >
                Floorplan ({floorplanCount}/{MEDIA_LIMITS.maxFloorplansPerArtifact}) · ≤ 5 MB
              </button>
            </div>

            {/* Drag-and-Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void validateAndUploadFiles(e.dataTransfer.files);
              }}
              className={`mt-4 flex flex-col items-center justify-center rounded-[14px] border-2 border-dashed px-6 py-8 text-center transition-colors ${
                dragOver
                  ? "border-terracotta bg-[#FDF8F6]"
                  : "border-subtle bg-canvas"
              }`}
            >
              <Upload className="h-7 w-7 text-terracotta" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-semibold text-ink">
                {uploading
                  ? "Uploading & analyzing with Thenjiwe..."
                  : "Drag & drop files here"}
              </p>
              <p className="mt-1 text-[12px] text-secondary">
                {uploadType === "image"
                  ? "JPG, PNG, or WebP (max 8 MB, auto-compressed to WebP)"
                  : "PDF, JPG, PNG, or WebP (max 5 MB)"}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={
                  uploadType === "image"
                    ? "image/jpeg,image/png,image/webp"
                    : "application/pdf,image/jpeg,image/png,image/webp"
                }
                onChange={(e) => void validateAndUploadFiles(e.target.files)}
                className="sr-only"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-[10px] bg-ink px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-ink/90 disabled:opacity-50"
              >
                Choose Files
              </button>
            </div>

            {/* Or Add Text Spec */}
            <form
              onSubmit={handleAddTextSpec}
              className="mt-5 space-y-2.5 border-t border-subtle pt-4"
            >
              <p className="text-[12.5px] font-semibold text-ink">
                Or add a Text Spec / Property Note
              </p>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink">
                  Spec Title
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <input
                  required
                  value={textSpecTitle}
                  onChange={(e) => setTextSpecTitle(e.target.value)}
                  placeholder="Spec title (e.g. Solar & Water Backup)"
                  className="h-9 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink">
                  Property Notes
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={textSpecBody}
                  onChange={(e) => setTextSpecBody(e.target.value)}
                  placeholder="Paste verified notes about light, orientation, levies, or finishes..."
                  className="w-full rounded-[10px] border border-subtle bg-canvas p-2.5 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13px]"
                />
              </div>
              <button
                type="submit"
                disabled={uploading || !textSpecTitle.trim()}
                className="rounded-[10px] border border-terracotta bg-surface px-4 py-2 text-[12.5px] font-semibold text-terracotta hover:bg-[#FDF8F6] disabled:opacity-50"
              >
                Add Text Spec
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Raw Property Details Modal */}
      {showDetailsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Edit raw property details"
          onClick={() => setShowDetailsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[20px] border border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[19px] font-bold text-ink">
                Edit Raw Details
              </h2>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                aria-label="Close details modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle text-ink hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDetails} className="mt-4 space-y-3">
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
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Artifact Title"
                  className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                    Suburb &amp; City
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    required
                    value={editSuburb}
                    onChange={(e) => setEditSuburb(e.target.value)}
                    placeholder="Suburb"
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
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="Price (ZAR)"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-ink">
                  Internal Street Address{" "}
                  <span className="font-normal text-muted">
                    (optional — private until viewing confirmed)
                  </span>
                </label>
                <input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="Internal Address"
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
                    value={editBeds}
                    onChange={(e) => setEditBeds(e.target.value)}
                    placeholder="Beds"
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
                    value={editBaths}
                    onChange={(e) => setEditBaths(e.target.value)}
                    placeholder="Baths"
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
                    value={editSize}
                    onChange={(e) => setEditSize(e.target.value)}
                    placeholder="Size m²"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  className="flex-1 rounded-[10px] border border-subtle py-2.5 text-[13px] font-semibold text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "details"}
                  className="flex-1 rounded-[10px] bg-terracotta py-2.5 text-[13px] font-semibold text-white hover:bg-terracotta-hover"
                >
                  Save Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
