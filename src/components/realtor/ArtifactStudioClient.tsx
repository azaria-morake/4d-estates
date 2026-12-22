"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  HardDrive,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatZar,
  MEDIA_LIMITS,
  ROOM_CATEGORY_OPTIONS,
  type ArtifactAsset,
  type ArtifactDetail,
  type ArtifactSummary,
} from "@/lib/realtorTypes";

type StudioStep = 1 | 2 | 3;

const STUDIO_STEPS: Array<{ num: StudioStep; code: string; label: string }> = [
  { num: 1, code: "01", label: "Property Basics" },
  { num: 2, code: "02", label: "Upload Assets" },
  { num: 3, code: "03", label: "Co-Tag & Publish" },
];

export function ArtifactStudioClient({
  initialArtifact,
  existingArtifacts = [],
  initialStep,
  realtorTierLimit = 10,
  activeArtifactCount,
}: {
  initialArtifact: ArtifactDetail | null;
  existingArtifacts?: ArtifactSummary[];
  initialStep?: StudioStep;
  realtorTierLimit?: number;
  activeArtifactCount?: number;
}) {
  const [artifact, setArtifact] = useState<ArtifactDetail | null>(initialArtifact);
  const [step, setStep] = useState<StudioStep>(
    initialStep ??
      (!initialArtifact
        ? 1
        : initialArtifact.assets.length > 0
          ? 3
          : 2)
  );

  // Step 1: Property Basics form state
  const [title, setTitle] = useState(initialArtifact?.title ?? "");
  const [suburb, setSuburb] = useState(initialArtifact?.suburb ?? "");
  const [internalAddress, setInternalAddress] = useState(
    initialArtifact?.internal_address ?? ""
  );
  const [priceZar, setPriceZar] = useState(
    initialArtifact ? String(initialArtifact.price_zar) : ""
  );
  const [beds, setBeds] = useState(
    initialArtifact ? String(initialArtifact.beds) : "2"
  );
  const [baths, setBaths] = useState(
    initialArtifact ? String(initialArtifact.baths) : "2"
  );
  const [sizeSqm, setSizeSqm] = useState(
    initialArtifact?.size_sqm ? String(initialArtifact.size_sqm) : ""
  );

  // Step 2: Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadType, setUploadType] = useState<"image" | "floorplan">("image");
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [textSpecTitle, setTextSpecTitle] = useState("");
  const [textSpecBody, setTextSpecBody] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(
    initialArtifact?.rights_confirmed ?? false
  );

  // Step 3: Co-tagging state
  const [activeAssetId, setActiveAssetId] = useState<string | null>(
    initialArtifact?.assets[0]?.id ?? null
  );
  const [tagDraft, setTagDraft] = useState("");

  // Shared feedback
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const assets = artifact?.assets ?? [];
  const activeAsset = useMemo(
    () => assets.find((a) => a.id === activeAssetId) || assets[0] || null,
    [assets, activeAssetId]
  );
  const activeIndex = activeAsset
    ? assets.findIndex((a) => a.id === activeAsset.id)
    : -1;

  const photoCount = assets.filter((a) => a.asset_type === "image").length;
  const floorplanCount = assets.filter((a) => a.asset_type === "floorplan").length;
  const confirmedCount = assets.filter((a) => a.is_confirmed).length;

  const currentActiveCount =
    activeArtifactCount ??
    existingArtifacts.filter((a) => a.status !== "archived").length;

  const refreshArtifact = async (artifactId: string) => {
    const res = await fetch(`/api/realtor/artifacts/${artifactId}`);
    if (res.ok) {
      const fresh = (await res.json()) as ArtifactDetail;
      setArtifact(fresh);
      setRightsConfirmed(fresh.rights_confirmed);
      return fresh;
    }
    return null;
  };

  const patchAssetLocal = (updated: ArtifactAsset) => {
    setArtifact((prev) => {
      if (!prev) return prev;
      const nextAssets = prev.assets.map((a) =>
        a.id === updated.id ? updated : a
      );
      return {
        ...prev,
        assets: nextAssets,
        confirmed_assets: nextAssets.filter((a) => a.is_confirmed).length,
      };
    });
  };

  // ---------- Step 1: Create or Update Basics ----------

  const handleSaveBasics = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedPrice = Number(priceZar.replace(/[^\d.]/g, ""));
    if (!title.trim() || !suburb.trim() || !parsedPrice || parsedPrice <= 0) {
      setError("Please fill in Artifact Title, Suburb & City, and a valid ZAR Price.");
      return;
    }

    setBusyAction("basics");
    try {
      const payload = {
        title: title.trim(),
        suburb: suburb.trim(),
        internal_address: internalAddress.trim(),
        price_zar: parsedPrice,
        beds: Number(beds) || 0,
        baths: Number(baths) || 0,
        size_sqm: sizeSqm ? Number(sizeSqm) : null,
      };

      const isCreating = !artifact;
      const res = await fetch(
        isCreating
          ? "/api/realtor/artifacts"
          : `/api/realtor/artifacts/${artifact.id}`,
        {
          method: isCreating ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || "Could not save Property Artifact details.");
        return;
      }

      const saved = data as ArtifactDetail;
      setArtifact(saved);
      setRightsConfirmed(saved.rights_confirmed);
      if (isCreating && typeof window !== "undefined") {
        window.history.replaceState(null, "", `/dashboard/studio/${saved.id}`);
      }
      setNotice(
        isCreating
          ? "Draft created. Now upload photos, floorplans, or notes."
          : "Property details saved."
      );
      setStep(2);
    } catch {
      setError("Network error while saving property details.");
    } finally {
      setBusyAction(null);
    }
  };

  // ---------- Step 2: Uploads & Text Specs ----------

  const validateAndUploadFiles = async (fileList: FileList | null) => {
    if (!artifact || !fileList || fileList.length === 0) return;
    setError(null);
    setNotice(null);

    const files = Array.from(fileList);
    setUploading(true);
    let lastUploadedId: string | null = null;
    let runningPhotos = photoCount;
    let runningFloorplans = floorplanCount;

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
          setError(
            `"${file.name}" rejected: videos are not supported in v1. Upload photos (≤ 8 MB) or floorplans (≤ 5 MB).`
          );
          continue;
        }
        if (file.size > maxBytes) {
          const limitMb = Math.round(maxBytes / (1024 * 1024));
          setError(`"${file.name}" exceeds the ${limitMb} MB ${effectiveType} limit.`);
          continue;
        }
        if (
          effectiveType === "image" &&
          runningPhotos >= MEDIA_LIMITS.maxPhotosPerArtifact
        ) {
          setError(
            `Maximum of ${MEDIA_LIMITS.maxPhotosPerArtifact} photos per Property Artifact reached.`
          );
          break;
        }
        if (
          effectiveType === "floorplan" &&
          runningFloorplans >= MEDIA_LIMITS.maxFloorplansPerArtifact
        ) {
          setError(
            `Maximum of ${MEDIA_LIMITS.maxFloorplansPerArtifact} floorplans per Property Artifact reached.`
          );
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
        if (effectiveType === "image") runningPhotos += 1;
        else runningFloorplans += 1;
        lastUploadedId = (data as ArtifactAsset).id;
      }

      const fresh = await refreshArtifact(artifact.id);
      if (lastUploadedId) {
        setActiveAssetId(lastUploadedId);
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
    if (!artifact) return;
    if (!textSpecTitle.trim() || textSpecBody.trim().length < 5) {
      setError("Please add a Spec Title and at least a short note.");
      return;
    }
    setUploading(true);
    setError(null);
    setNotice(null);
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
      await refreshArtifact(artifact.id);
      setActiveAssetId(data.id);
      setNotice("Text spec added and analyzed with Thenjiwe AI.");
    } finally {
      setUploading(false);
    }
  };

  const handleToggleRights = async (checked: boolean) => {
    setRightsConfirmed(checked);
    if (!artifact) return;
    await fetch(`/api/realtor/artifacts/${artifact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rights_confirmed: checked }),
    });
  };

  // ---------- Step 3: Co-Tagging & Publish ----------

  const handleRemoveTag = async (tag: string) => {
    if (!artifact || !activeAsset) return;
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
    if (!artifact || !activeAsset || !tagDraft.trim()) return;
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
    if (!artifact || !activeAsset) return;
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
    if (!artifact || !activeAsset) return;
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
        const nextUnconfirmed = assets.find(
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
    if (!artifact || !activeAsset) return;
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
    if (!artifact) return;
    setBusyAction("delete");
    try {
      const res = await fetch(
        `/api/realtor/artifacts/${artifact.id}/assets/${assetId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const fresh = await refreshArtifact(artifact.id);
        if (fresh) {
          setActiveAssetId(fresh.assets[0]?.id ?? null);
        }
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    if (!artifact) return;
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

  const canEnterStep = (target: StudioStep) => {
    if (target === 1) return true;
    return Boolean(artifact);
  };

  return (
    <div className={step === 3 && artifact ? "pb-24" : "pb-10"}>
      {/* Studio Top Bar */}
      <div className="flex flex-col gap-3 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            REALTOR PORTAL / ARTIFACT STUDIO
          </p>
          <h1 className="mt-1 truncate font-display text-[24px] font-extrabold tracking-[-0.025em] text-ink sm:text-[28px]">
            {artifact ? artifact.title : "Build a Property Artifact"}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {artifact && (
            <span className="rounded-full border border-subtle bg-surface px-3 py-1 text-[12px] font-medium text-secondary">
              {artifact.status === "live"
                ? "Live in Thenjiwe"
                : `Draft · ${assets.length} ${assets.length === 1 ? "Asset" : "Assets"}`}
            </span>
          )}
          {artifact && step === 3 && (
            <button
              type="button"
              disabled={busyAction === "publish"}
              onClick={handlePublish}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-terracotta px-4 text-[13px] font-semibold text-white transition-colors hover:bg-terracotta-hover disabled:opacity-60"
            >
              <span>
                {busyAction === "publish" ? "Publishing..." : "Publish to Thenjiwe"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 3-Step Guided Studio Progress Bar */}
      <nav
        aria-label="Artifact Studio steps"
        className="mt-5 grid grid-cols-3 gap-2.5 rounded-[16px] border border-subtle bg-surface p-2"
      >
        {STUDIO_STEPS.map((s) => {
          const isCurrent = step === s.num;
          const unlocked = canEnterStep(s.num);
          const isComplete =
            (s.num === 1 && Boolean(artifact)) ||
            (s.num === 2 && assets.length > 0 && step === 3) ||
            (s.num === 3 && artifact?.status === "live");
          return (
            <button
              key={s.num}
              type="button"
              disabled={!unlocked}
              onClick={() => {
                setError(null);
                setNotice(null);
                setStep(s.num);
              }}
              className={`flex items-center justify-center gap-2 rounded-[10px] px-3 py-2.5 text-left transition-colors sm:justify-start ${
                isCurrent
                  ? "bg-[#FDF3EF] text-ink ring-1 ring-terracotta/40"
                  : unlocked
                    ? "text-secondary hover:bg-surface-muted/70 hover:text-ink"
                    : "cursor-not-allowed text-muted/60"
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-bold ${
                  isCurrent
                    ? "bg-terracotta text-white"
                    : isComplete
                      ? "bg-sage text-white"
                      : "bg-surface-muted text-secondary"
                }`}
              >
                {isComplete && !isCurrent ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  s.code
                )}
              </span>
              <span className="hidden text-[13px] font-semibold sm:inline">
                {s.label}
              </span>
            </button>
          );
        })}
      </nav>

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

      {/* ================= STEP 1: PROPERTY BASICS ================= */}
      {step === 1 && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveBasics}
            className="rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6 lg:col-span-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-subtle pb-4">
              <div>
                <h2 className="font-display text-[19px] font-bold text-ink">
                  Property Basics
                </h2>
                <p className="mt-1 text-[13px] text-secondary">
                  Start with the core facts. Next, you&apos;ll upload room photos
                  and floorplans for Thenjiwe to analyze.
                </p>
              </div>
              <span className="shrink-0 text-[11.5px] text-muted">
                <span className="text-terracotta" aria-hidden="true">*</span> Required
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="studio-title"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  Artifact Title
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <input
                  id="studio-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sunlit Courtyard Home"
                  className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="studio-suburb"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Suburb &amp; City
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id="studio-suburb"
                    required
                    value={suburb}
                    onChange={(e) => setSuburb(e.target.value)}
                    placeholder="e.g. Parkhurst, Johannesburg"
                    className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-price"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Price (ZAR)
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id="studio-price"
                    required
                    value={priceZar}
                    onChange={(e) => setPriceZar(e.target.value)}
                    placeholder="e.g. 2850000"
                    className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="studio-address"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  Internal Street Address{" "}
                  <span className="font-normal text-muted">
                    (optional — kept private until viewing confirmed)
                  </span>
                </label>
                <input
                  id="studio-address"
                  value={internalAddress}
                  onChange={(e) => setInternalAddress(e.target.value)}
                  placeholder="e.g. 14 Maple Road, Oakdale"
                  className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3.5">
                <div>
                  <label
                    htmlFor="studio-beds"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Beds
                  </label>
                  <input
                    id="studio-beds"
                    type="number"
                    min="0"
                    value={beds}
                    onChange={(e) => setBeds(e.target.value)}
                    className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-baths"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Baths
                  </label>
                  <input
                    id="studio-baths"
                    type="number"
                    min="0"
                    step="0.5"
                    value={baths}
                    onChange={(e) => setBaths(e.target.value)}
                    className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-size"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Size (m²)
                  </label>
                  <input
                    id="studio-size"
                    type="number"
                    min="0"
                    value={sizeSqm}
                    onChange={(e) => setSizeSqm(e.target.value)}
                    placeholder="112"
                    className="h-11 w-full rounded-[10px] border border-subtle bg-canvas px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-subtle pt-4">
              <button
                type="submit"
                disabled={busyAction === "basics"}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-terracotta px-6 text-[14px] font-semibold text-white transition-colors hover:bg-terracotta-hover disabled:opacity-60"
              >
                <span>
                  {busyAction === "basics"
                    ? "Saving..."
                    : artifact
                      ? "Save Changes & Continue"
                      : "Save & Continue to Upload Assets"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Right Guide Column */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-[20px] border border-subtle bg-surface p-5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-terracotta">
                HOW IT WORKS
              </p>
              <h3 className="mt-1.5 font-display text-[17px] font-bold text-ink">
                Built for Thenjiwe, not filter grids.
              </h3>
              <ol className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-secondary">
                <li>
                  <strong className="font-semibold text-ink">1. Property Basics</strong>{" "}
                  — Core price, suburb, and size (internal address stays private until viewing confirmation).
                </li>
                <li>
                  <strong className="font-semibold text-ink">2. Upload Assets</strong>{" "}
                  — Unwatermarked room photos, floorplans, or notes.
                </li>
                <li>
                  <strong className="font-semibold text-ink">3. Co-Tag &amp; Publish</strong>{" "}
                  — Review and approve Thenjiwe&apos;s semantic room tags before going live.
                </li>
              </ol>

              <div className="mt-4 rounded-[12px] border border-subtle bg-canvas p-3 text-[12px] text-secondary">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  <HardDrive className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
                  Media limits
                </p>
                <p className="mt-1">
                  Photos ≤ 8 MB (up to 15, auto-compressed to WebP) · Floorplans ≤ 5 MB (up to 2).
                </p>
              </div>

              <div className="mt-3 rounded-[12px] border border-subtle bg-canvas px-3 py-2 text-[12px] font-medium text-ink">
                Portfolio capacity: {currentActiveCount} / {realtorTierLimit} active artifacts
              </div>
            </div>
          </aside>

          {/* Optional Resume Existing Artifacts Strip (when starting from scratch) */}
          {!artifact && existingArtifacts.length > 0 && (
            <div className="lg:col-span-12">
              <div className="rounded-[20px] border border-subtle bg-surface p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-[15.5px] font-bold text-ink">
                    Or resume an existing Property Artifact
                  </h3>
                  <Link
                    href="/dashboard/artifacts"
                    className="text-[12.5px] font-semibold text-terracotta hover:underline"
                  >
                    View all →
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {existingArtifacts.slice(0, 6).map((item) => (
                    <Link
                      key={item.id}
                      href={`/dashboard/studio/${item.id}`}
                      className="flex items-center gap-3 rounded-[12px] border border-subtle bg-canvas p-2.5 transition-colors hover:border-terracotta/40"
                    >
                      <div className="h-12 w-14 shrink-0 overflow-hidden rounded-[8px] bg-surface-muted">
                        {item.cover_url ? (
                          <img
                            src={item.cover_url}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {item.title}
                        </p>
                        <p className="truncate text-[11.5px] text-secondary">
                          {item.suburb} · {formatZar(item.price_zar)}
                        </p>
                        <p className="text-[11px] font-medium text-muted">
                          {item.confirmed_assets}/{item.total_assets} assets confirmed
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= STEP 2: UPLOAD ASSETS ================= */}
      {step === 2 && artifact && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Drag & Drop Upload Canvas */}
            <div className="rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setUploadType("image")}
                  className={`flex-1 rounded-[10px] border py-2.5 text-[12.5px] font-semibold transition-colors ${
                    uploadType === "image"
                      ? "border-terracotta bg-[#FDF8F6] text-terracotta"
                      : "border-subtle bg-canvas text-secondary hover:text-ink"
                  }`}
                >
                  Room Photos ({photoCount}/{MEDIA_LIMITS.maxPhotosPerArtifact}) · ≤ 8 MB
                </button>
                <button
                  type="button"
                  onClick={() => setUploadType("floorplan")}
                  className={`flex-1 rounded-[10px] border py-2.5 text-[12.5px] font-semibold transition-colors ${
                    uploadType === "floorplan"
                      ? "border-terracotta bg-[#FDF8F6] text-terracotta"
                      : "border-subtle bg-canvas text-secondary hover:text-ink"
                  }`}
                >
                  Floorplans ({floorplanCount}/{MEDIA_LIMITS.maxFloorplansPerArtifact}) · ≤ 5 MB
                </button>
              </div>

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
                className={`mt-4 flex min-h-[220px] flex-col items-center justify-center rounded-[14px] border-2 border-dashed px-6 py-10 text-center transition-colors ${
                  dragOver
                    ? "border-terracotta bg-[#FDF8F6]"
                    : "border-subtle bg-canvas"
                }`}
              >
                <Upload className="h-8 w-8 text-terracotta" aria-hidden="true" />
                <p className="mt-3 text-[14.5px] font-semibold text-ink">
                  {uploading
                    ? "Uploading & analyzing with Thenjiwe..."
                    : "Drag & drop files here"}
                </p>
                <p className="mt-1 text-[12.5px] text-secondary">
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
                  className="mt-4 rounded-[10px] bg-ink px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-ink/90 disabled:opacity-50"
                >
                  Choose Files
                </button>
              </div>
            </div>

            {/* Text Spec / Property Note Card */}
            <form
              onSubmit={handleAddTextSpec}
              className="flex flex-col justify-between rounded-[20px] border border-subtle bg-surface p-5 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-6 lg:col-span-5"
            >
              <div className="space-y-3.5">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-ink">
                    Add a Text Spec / Note
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-secondary">
                    Capture facts photos don&apos;t show — solar backup, morning sun,
                    walkable bakeries, or levies.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="studio-spec-title"
                    className="mb-1 block text-[12.5px] font-semibold text-ink"
                  >
                    Spec Title
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id="studio-spec-title"
                    required
                    value={textSpecTitle}
                    onChange={(e) => setTextSpecTitle(e.target.value)}
                    placeholder="e.g. Solar & Water Backup"
                    className="h-10 w-full rounded-[10px] border border-subtle bg-canvas px-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="studio-spec-body"
                    className="mb-1 block text-[12.5px] font-semibold text-ink"
                  >
                    Property Notes
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <textarea
                    id="studio-spec-body"
                    required
                    rows={4}
                    value={textSpecBody}
                    onChange={(e) => setTextSpecBody(e.target.value)}
                    placeholder="Paste verified notes about light, orientation, levies, or finishes..."
                    className="w-full rounded-[10px] border border-subtle bg-canvas p-3 text-base text-ink focus:border-terracotta focus:outline-none sm:text-[13px]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={uploading || !textSpecTitle.trim()}
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-terracotta bg-surface px-4 text-[13px] font-semibold text-terracotta hover:bg-[#FDF8F6] disabled:opacity-50"
              >
                Add Text Spec
              </button>
            </form>
          </div>

          {/* Uploaded Assets Overview Grid */}
          <div className="rounded-[20px] border border-subtle bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-bold text-ink">
                Uploaded Assets ({assets.length})
              </h2>
              <label className="flex items-start gap-2 text-[12px] text-secondary">
                <input
                  type="checkbox"
                  checked={rightsConfirmed}
                  onChange={(e) => void handleToggleRights(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#C86D51]"
                />
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
                  I hold legal rights to publish all uploaded text and media.
                </span>
              </label>
            </div>

            {assets.length === 0 ? (
              <p className="mt-4 rounded-[12px] border border-subtle bg-canvas px-4 py-8 text-center text-[13px] text-secondary">
                No assets uploaded yet. Drop a room photo, floorplan, or text spec
                above to get started.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="group relative overflow-hidden rounded-[12px] border border-subtle bg-canvas"
                  >
                    <div className="flex h-28 items-center justify-center overflow-hidden bg-surface-muted">
                      {asset.asset_type === "text_spec" ||
                      asset.mime_type === "application/pdf" ? (
                        <FileText className="h-7 w-7 text-secondary" aria-hidden="true" />
                      ) : (
                        <img
                          src={asset.storage_url}
                          alt={asset.filename}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-[12px] font-semibold text-ink">
                        {asset.filename}
                      </p>
                      <p className="mt-0.5 text-[11px] text-secondary">
                        {asset.room_category.replace("_", " ")} ·{" "}
                        {asset.asset_type === "text_spec"
                          ? "Note"
                          : formatBytes(asset.file_size_bytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === "delete"}
                      onClick={() => void handleDeleteAsset(asset.id)}
                      aria-label={`Delete ${asset.filename}`}
                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-secondary shadow-xs hover:text-terracotta"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-subtle bg-surface px-4 text-[13px] font-semibold text-ink hover:bg-surface-muted"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Property Basics</span>
              </button>

              <button
                type="button"
                disabled={assets.length === 0}
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setStep(3);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-terracotta px-5 text-[13.5px] font-semibold text-white hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Continue to Co-Tag &amp; Publish</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= STEP 3: CO-TAG & PUBLISH ================= */}
      {step === 3 && artifact && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Asset Preview + Bottom Thumbnail Rail */}
            <div className="rounded-[20px] border border-subtle bg-surface p-4 shadow-[0_8px_24px_-14px_rgba(24,24,27,0.08)] sm:p-5 lg:col-span-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
                  {activeAsset
                    ? `ASSET ${String(activeIndex + 1).padStart(2, "0")} OF ${String(
                        assets.length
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

              <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-[14px] border border-subtle bg-canvas sm:min-h-[340px]">
                {!activeAsset ? (
                  <div className="p-8 text-center">
                    <Upload className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
                    <p className="mt-3 text-[14px] font-semibold text-ink">
                      Upload photos, floorplans, or notes
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-terracotta px-4 py-2 text-[13px] font-semibold text-white hover:bg-terracotta-hover"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Go to Upload Assets</span>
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
                {assets.map((asset, idx) => {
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
                    setStep(2);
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
                  Upload an asset in Step 2 to inspect and approve its semantic
                  tags.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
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

                  <div className="rounded-[12px] border border-subtle bg-canvas/70 p-3">
                    <p className="text-[12px] font-semibold text-ink">
                      Property Metrics Translation
                    </p>
                    <p className="mt-0.5 text-[12px] text-secondary">
                      {artifact.size_sqm
                        ? `${artifact.size_sqm} m² total property`
                        : "Dimensions optional"}{" "}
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

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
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
                  {confirmedCount} of {assets.length} assets confirmed
                </span>
                <label className="flex items-start gap-2 text-[11.5px] leading-snug text-secondary">
                  <input
                    type="checkbox"
                    checked={rightsConfirmed}
                    onChange={(e) => void handleToggleRights(e.target.checked)}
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
        </>
      )}
    </div>
  );
}
