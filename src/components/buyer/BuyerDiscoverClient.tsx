"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  History,
  MapPin,
  Plus,
} from "lucide-react";
import { ThenjiweAvatar } from "@/components/BrandMarks";
import { BookViewingModal } from "./BookViewingModal";
import {
  formatZar,
  type BuyerConversation,
  type BuyerMessage,
  type BuyerProfile,
  type MatchedArtifactCard,
} from "@/lib/buyerTypes";

const STARTER_PROMPTS = [
  "Two-bedroom in a quiet neighborhood, walkable to a bakery, lots of morning light.",
  "Modern home with high ceilings and a calm living space.",
  "Sunlit courtyard townhouse ideal for working from home.",
];

const BAR_DELAYS = ["0ms", "140ms", "280ms", "420ms"];

function ThenjiweBars({
  colorClass = "bg-[#C86D51]",
}: {
  colorClass?: string;
}) {
  return (
    <span
      className="inline-flex h-3.5 items-center gap-[2.5px]"
      aria-hidden="true"
    >
      {BAR_DELAYS.map((delay) => (
        <span
          key={delay}
          className={`thenjiwe-bar block h-3.5 w-[2px] rounded-[1px] ${colorClass}`}
          style={{ animationDelay: delay }}
        />
      ))}
    </span>
  );
}

export function BuyerDiscoverClient({
  buyer,
  initialConversations,
  initialConversationId,
  initialMessages,
  initialSavedIds,
  pinnedArtifactId = null,
}: {
  buyer: BuyerProfile;
  initialConversations: BuyerConversation[];
  initialConversationId: string | null;
  initialMessages: BuyerMessage[];
  initialSavedIds: string[];
  pinnedArtifactId?: string | null;
}) {
  const [conversations, setConversations] =
    useState<BuyerConversation[]>(initialConversations);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConversationId
  );
  const [messages, setMessages] = useState<BuyerMessage[]>(initialMessages);
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(initialSavedIds)
  );
  const [showHistory, setShowHistory] = useState(false);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [streamPhase, setStreamPhase] = useState<
    "connecting" | "thinking" | "searching" | "responding" | null
  >(null);
  const [streamThought, setStreamThought] = useState("");
  const [streamReply, setStreamReply] = useState("");
  const [showThoughtDetails, setShowThoughtDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingCard, setBookingCard] = useState<MatchedArtifactCard | null>(null);
  const [activePinnedId, setActivePinnedId] = useState<string | null>(
    pinnedArtifactId
  );
  const [expandedFloorplan, setExpandedFloorplan] = useState<string | null>(null);
  const [expandedExterior, setExpandedExterior] = useState<Record<string, boolean>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending, streamPhase, streamThought, streamReply]);

  const initials = buyer.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  const ensureConversation = async (): Promise<string | null> => {
    if (activeConvId) return activeConvId;
    const res = await fetch("/api/buyer/conversations", { method: "POST" });
    if (!res.ok) return null;
    const conv = (await res.json()) as BuyerConversation;
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    return conv.id;
  };

  const handleNewConversation = async () => {
    setError(null);
    setActivePinnedId(null);
    const res = await fetch("/api/buyer/conversations", { method: "POST" });
    if (res.ok) {
      const conv = (await res.json()) as BuyerConversation;
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv.id);
      setMessages([]);
      setShowHistory(false);
      inputRef.current?.focus();
    }
  };

  const handleSwitchConversation = async (convId: string) => {
    setError(null);
    setActiveConvId(convId);
    setShowHistory(false);
    const res = await fetch(
      `/api/buyer/conversations/${encodeURIComponent(convId)}/messages`
    );
    if (res.ok) {
      setMessages((await res.json()) as BuyerMessage[]);
    }
  };

  const sendMessage = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (cleaned.length < 1 || sending) return;
    setError(null);
    setInput("");
    setSending(true);
    setPendingUserText(cleaned);
    setStreamPhase("connecting");
    setStreamThought("");
    setStreamReply("");
    setShowThoughtDetails(false);

    try {
      const convId = await ensureConversation();
      if (!convId) {
        setError("Could not start a conversation. Please try again.");
        return;
      }
      const res = await fetch(
        `/api/buyer/conversations/${encodeURIComponent(convId)}/messages/stream`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({
            content: cleaned,
            pinned_artifact_id: activePinnedId,
          }),
        }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.detail || "Thenjiwe could not respond right now.");
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("text/event-stream") || !res.body) {
        const data = await res.json().catch(() => ({}));
        if (!data.user_message || !data.assistant_message) {
          setError(data.detail || "Thenjiwe could not respond right now.");
          return;
        }
        setMessages((prev) => [
          ...prev,
          data.user_message as BuyerMessage,
          data.assistant_message as BuyerMessage,
        ]);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId && c.title === "New Search"
              ? {
                  ...c,
                  title: cleaned.slice(0, 48),
                  message_count: c.message_count + 2,
                }
              : c
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;
      let sawError = false;

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const jsonText = trimmed.slice(5).trim();
        if (!jsonText) return;
        let evt: Record<string, unknown>;
        try {
          evt = JSON.parse(jsonText) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = evt.type;
        if (type === "status") {
          const phase = evt.phase;
          if (
            phase === "thinking" ||
            phase === "searching" ||
            phase === "responding"
          ) {
            setStreamPhase(phase);
          }
        } else if (type === "thought_delta") {
          const text = typeof evt.text === "string" ? evt.text : "";
          if (text) {
            setStreamThought((prev) => prev + text);
          }
        } else if (type === "reply_delta") {
          const text = typeof evt.text === "string" ? evt.text : "";
          if (text) {
            setStreamPhase("responding");
            setStreamReply((prev) => prev + text);
          }
        } else if (type === "done") {
          completed = true;
          const userMsg = evt.user_message as BuyerMessage | undefined;
          const assistantMsg = evt.assistant_message as BuyerMessage | undefined;
          if (userMsg && assistantMsg) {
            setMessages((prev) => [...prev, userMsg, assistantMsg]);
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId && c.title === "New Search"
                  ? {
                      ...c,
                      title: cleaned.slice(0, 48),
                      message_count: c.message_count + 2,
                    }
                  : c
              )
            );
          }
        } else if (type === "error") {
          sawError = true;
          const detail =
            typeof evt.detail === "string"
              ? evt.detail
              : "Thenjiwe could not respond right now.";
          setError(detail);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";
        for (const block of parts) {
          for (const line of block.split("\n")) {
            processLine(line);
          }
        }
      }
      if (buffer.trim()) {
        for (const line of buffer.split("\n")) {
          processLine(line);
        }
      }
      if (!completed && !sawError) {
        setError("Connection closed before Thenjiwe finished responding.");
      }
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSending(false);
      setPendingUserText(null);
      setStreamPhase(null);
      setStreamThought("");
      setStreamReply("");
      setShowThoughtDetails(false);
    }
  };

  const handleSaveCard = async (card: MatchedArtifactCard) => {
    const res = await fetch("/api/buyer/shortlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        artifact_id: card.artifact_id,
        match_reason: card.match_reason,
        match_score: card.match_score,
        priority_asset_url:
          card.priority_rooms[0]?.storage_url || card.exterior_url || null,
      }),
    });
    if (res.ok) {
      setSavedIds((prev) => new Set(prev).add(card.artifact_id));
    }
  };

  const handleFollowUp = (chip: string, card?: MatchedArtifactCard) => {
    const lower = chip.toLowerCase();
    if (lower.includes("floorplan") && card?.floorplan_url) {
      setExpandedFloorplan(card.floorplan_url);
      return;
    }
    if (lower.includes("exterior") && card) {
      setExpandedExterior((prev) => ({
        ...prev,
        [card.artifact_id]: !prev[card.artifact_id],
      }));
      return;
    }
    void sendMessage(chip);
  };

  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col">
      {/* Workspace Header */}
      <div className="flex flex-col gap-3 border-b border-[#26262A] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-[#F4F4F5] sm:text-[26px]">
            Discover — Thenjiwe Workspace
          </h1>
          <p className="mt-0.5 text-[13px] text-[#A1A1AA]">
            Thenjiwe · Conversational Agentic Real Estate
          </p>
        </div>

        <div className="relative flex items-center gap-2">
          {conversations.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((p) => !p)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3 text-[12.5px] font-medium text-[#E4E4E7] hover:bg-[#1F1F22]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>History</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-3.5 text-[12.5px] font-semibold text-[#F4F4F5] hover:border-[#C86D51]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Conversation</span>
          </button>

          {showHistory && (
            <div className="absolute right-0 top-11 z-30 w-72 rounded-[14px] border border-[#2A2A2E] bg-[#161618] p-2 shadow-2xl">
              <p className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Recent Searches
              </p>
              <div className="mt-1 max-h-60 space-y-0.5 overflow-y-auto">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSwitchConversation(conv.id)}
                    className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                      conv.id === activeConvId
                        ? "bg-[#C86D51] font-semibold text-white"
                        : "text-[#A1A1AA] hover:bg-[#1F1F22] hover:text-[#F4F4F5]"
                    }`}
                  >
                    <span className="truncate">{conv.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div className="flex-1 space-y-6 py-6">
        {activePinnedId && (
          <div className="flex items-center justify-between rounded-[10px] border border-[#C86D51] bg-[#C86D51] px-3.5 py-2 text-[12.5px] font-medium text-white">
            <span>Focused on your shortlisted Property Artifact.</span>
            <button
              type="button"
              onClick={() => setActivePinnedId(null)}
              className="font-semibold underline"
            >
              Clear focus
            </button>
          </div>
        )}

        {messages.length === 0 && !pendingUserText ? (
          <div className="mx-auto flex max-w-2xl flex-col items-center py-12 text-center">
            <ThenjiweAvatar size="lg" />
            <h2 className="mt-4 font-display text-[22px] font-bold text-[#F4F4F5]">
              Describe the life you want to live.
            </h2>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#A1A1AA]">
              No rigid filters or listing grids. Mention light, orientation,
              walkable spots, or specific rooms you care about — Thenjiwe pulls
              those exact rooms first.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-full border border-[#2A2A2E] bg-[#161618] px-4 py-2 text-left text-[12.5px] font-medium text-[#E4E4E7] transition-colors hover:border-[#C86D51] hover:bg-[#1F1F22]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          (() => {
            const lastAssistantId = [...messages]
              .reverse()
              .find((m) => m.role === "assistant")?.id;
            return messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex items-start justify-end gap-3">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm border border-[#2A2A2E] bg-[#1F1F22] px-4 py-3 text-[14px] leading-relaxed text-[#F4F4F5]">
                    {msg.content}
                  </div>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3F3F46] bg-[#27272A] font-display text-[11px] font-bold text-[#F4F4F5]">
                    {initials || "AM"}
                  </span>
                </div>
              );
            }

            const firstCard = msg.matched_cards[0];
            const showFollowUps =
              !sending && msg.id === lastAssistantId && msg.follow_ups.length > 0;
            return (
              <div key={msg.id} className="flex items-start gap-3">
                <ThenjiweAvatar size="md" className="mt-0.5" />
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="max-w-3xl rounded-2xl rounded-tl-sm border border-[#2A2A2E] bg-[#161618] p-4 sm:p-5">
                    <p className="whitespace-pre-line text-[14px] leading-relaxed text-[#E4E4E7]">
                      {msg.content}
                    </p>

                    {/* Inline Matched Property Artifact Cards */}
                    {msg.matched_cards.map((card) => {
                      const isSaved = savedIds.has(card.artifact_id);
                      const showingExterior = Boolean(expandedExterior[card.artifact_id]);
                      const roomsToShow = showingExterior && card.exterior_url
                        ? [
                            {
                              id: "ext",
                              room_category: "exterior",
                              label: "Exterior",
                              caption: card.title,
                              storage_url: card.exterior_url,
                            },
                            ...card.priority_rooms.slice(0, 1),
                          ]
                        : card.priority_rooms;

                      return (
                        <div
                          key={card.artifact_id}
                          className="mt-4 overflow-hidden rounded-[16px] border border-[#2A2A2E] bg-[#111113]"
                        >
                          {/* Priority Room Assets First (Side-by-Side when 2) */}
                          {roomsToShow.length > 0 && (
                            <div
                              className={`grid gap-1.5 p-1.5 ${
                                roomsToShow.length >= 2
                                  ? "grid-cols-1 sm:grid-cols-2"
                                  : "grid-cols-1"
                              }`}
                            >
                              {roomsToShow.map((room) => (
                                <div
                                  key={room.id}
                                  className="relative h-44 overflow-hidden rounded-[12px] bg-[#1F1F22] sm:h-48"
                                >
                                  <img
                                    src={room.storage_url}
                                    alt={room.label}
                                    className="h-full w-full object-cover"
                                  />
                                  <div
                                    className="absolute inset-0"
                                    style={{
                                      background:
                                        "linear-gradient(180deg, transparent 45%, rgba(15,15,16,0.88) 100%)",
                                    }}
                                    aria-hidden="true"
                                  />
                                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#F4F4F5]">
                                      {room.label}
                                    </p>
                                    {room.caption && (
                                      <p className="mt-0.5 truncate text-[11.5px] text-[#D4D4D8]">
                                        {room.caption}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Artifact Summary & Actions */}
                          <div className="p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h3 className="font-display text-[16px] font-bold text-[#F4F4F5]">
                                  {card.title}
                                </h3>
                                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#A1A1AA]">
                                  <MapPin className="h-3.5 w-3.5 text-[#C86D51]" aria-hidden="true" />
                                  <span>{card.suburb}</span>
                                </p>
                                <p className="mt-1 font-display text-[22px] font-extrabold text-[#F4F4F5] tabular-nums">
                                  {formatZar(card.price_zar)}
                                </p>
                                <p className="mt-0.5 text-[12.5px] text-[#A1A1AA] tabular-nums">
                                  {card.beds} Beds · {card.baths} Baths
                                  {card.size_sqm ? ` · ${card.size_sqm} m²` : ""}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#3D5A4C] px-2.5 py-1 text-[11.5px] font-semibold text-white">
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                {card.match_score}% Match
                              </span>
                            </div>

                            {card.tags.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {card.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md border border-[#2A2A2E] bg-[#1F1F22] px-2.5 py-0.5 text-[11.5px] font-medium text-[#D4D4D8]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={() => setBookingCard(card)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#C86D51] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#B55E44]"
                              >
                                <span>Book a Viewing</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveCard(card)}
                                disabled={isSaved}
                                className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-4 text-[13px] font-semibold transition-colors ${
                                  isSaved
                                    ? "border-[#3D5A4C] bg-[#3D5A4C] text-white"
                                    : "border-[#2A2A2E] bg-[#1F1F22] text-[#F4F4F5] hover:border-[#C86D51]"
                                }`}
                              >
                                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isSaved ? "Saved to Shortlist" : "Save to Shortlist"}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Follow-Up Chips (latest assistant turn only) */}
                  {showFollowUps && (
                    <div className="flex flex-wrap gap-2">
                      {msg.follow_ups.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={sending}
                          onClick={() => handleFollowUp(chip, firstCard)}
                          className="rounded-full border border-[#2A2A2E] bg-[#161618] px-3.5 py-1.5 text-[12px] font-medium text-[#D4D4D8] transition-colors hover:border-[#C86D51] hover:bg-[#1F1F22] disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          });
          })()
        )}

        {sending && (
          <div className="space-y-4">
            {pendingUserText && (
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-[82%] rounded-2xl rounded-tr-sm border border-[#2A2A2E] bg-[#1F1F22] px-4 py-3 text-[14px] leading-relaxed text-[#F4F4F5]">
                  {pendingUserText}
                </div>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3F3F46] bg-[#27272A] font-display text-[11px] font-bold text-[#F4F4F5]">
                  {initials || "AM"}
                </span>
              </div>
            )}

            <div className="flex items-start gap-3">
              <ThenjiweAvatar size="md" className="mt-0.5" />
              <div className="min-w-0 flex-1 space-y-2.5">
                {streamPhase === "thinking" && (
                  <div className="max-w-2xl rounded-[12px] border border-[#2A2A2E] bg-[#161618] px-3.5 py-2.5 text-[12.5px] text-[#A1A1AA]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2.5">
                        <ThenjiweBars colorClass="bg-[#C86D51]" />
                        <span className="thenjiwe-shimmer-text font-mono text-[11.5px] font-semibold uppercase tracking-[0.08em]">
                          Thinking
                        </span>
                      </span>
                      {streamThought && (
                        <button
                          type="button"
                          onClick={() => setShowThoughtDetails((p) => !p)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                        >
                          <span>{showThoughtDetails ? "Hide" : "Show"}</span>
                          <ChevronDown
                            className={`h-3 w-3 transition-transform ${
                              showThoughtDetails ? "rotate-180" : ""
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                    {streamThought && showThoughtDetails && (
                      <p className="mt-2 whitespace-pre-wrap text-[12px] leading-relaxed text-[#D4D4D8]">
                        {streamThought}
                      </p>
                    )}
                  </div>
                )}

                {streamPhase === "searching" && (
                  <div className="inline-flex items-center gap-2.5 rounded-[10px] border border-[#C86D51] bg-[#C86D51] px-3.5 py-2 font-mono text-[11.5px] font-semibold text-white">
                    <ThenjiweBars colorClass="bg-white" />
                    <span className="thenjiwe-shimmer-on-accent">
                      Reviewing live Property Artifacts
                    </span>
                  </div>
                )}

                {streamReply ? (
                  <div className="max-w-3xl rounded-2xl rounded-tl-sm border border-[#2A2A2E] bg-[#161618] p-4 sm:p-5">
                    <p className="whitespace-pre-line text-[14px] leading-relaxed text-[#E4E4E7]">
                      {streamReply}
                      <span
                        className="thenjiwe-caret ml-0.5 inline-block h-[14px] w-[2px] bg-[#C86D51] align-middle"
                        aria-hidden="true"
                      />
                    </p>
                  </div>
                ) : (
                  streamPhase !== "thinking" &&
                  streamPhase !== "searching" && (
                    <div
                      className="inline-flex items-center rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3.5 py-2.5"
                      role="status"
                      aria-label="Thenjiwe is preparing a response"
                    >
                      <ThenjiweBars colorClass="bg-[#C86D51]" />
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Sticky Input Bar (16px minimum on mobile to prevent iOS zoom) */}
      <div className="sticky bottom-0 bg-[#0F0F10]/95 pb-2 pt-3 backdrop-blur-md">
        {error && (
          <p className="mb-2 text-center text-[12.5px] font-medium text-[#E8A08A]">
            {error}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="mx-auto flex max-w-3xl items-center gap-2 rounded-[14px] border border-[#2A2A2E] bg-[#161618] py-1.5 pl-4 pr-1.5 focus-within:border-[#C86D51]"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            maxLength={600}
            disabled={sending}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your ideal home..."
            aria-label="Describe your ideal home"
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || input.trim().length < 1}
            aria-label="Send message to Thenjiwe"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#C86D51] text-white transition-colors hover:bg-[#B55E44] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-[#71717A]">
          Prototype preview powered by AI. Please do not share sensitive financial or ID numbers. Protected under POPIA.
        </p>
      </div>

      {/* Floorplan Viewer Modal */}
      {expandedFloorplan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setExpandedFloorplan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[18px] border border-[#2A2A2E] bg-[#161618] p-5 text-[#F4F4F5]"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-[17px] font-bold">Floorplan</h2>
              <button
                type="button"
                onClick={() => setExpandedFloorplan(null)}
                className="text-[13px] font-semibold text-[#C86D51]"
              >
                Close
              </button>
            </div>
            {expandedFloorplan.endsWith(".pdf") ? (
              <a
                href={expandedFloorplan}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-[10px] bg-[#C86D51] px-4 py-2 text-[13px] font-semibold text-white"
              >
                Open PDF Floorplan →
              </a>
            ) : (
              <img
                src={expandedFloorplan}
                alt="Property floorplan"
                className="max-h-[70vh] w-full rounded-[12px] object-contain"
              />
            )}
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingCard && (
        <BookViewingModal
          artifactId={bookingCard.artifact_id}
          artifactTitle={`${bookingCard.title} — ${bookingCard.suburb}`}
          defaultDesire={bookingCard.match_reason}
          priorityFeatures={bookingCard.tags}
          onClose={() => setBookingCard(null)}
        />
      )}
    </div>
  );
}
