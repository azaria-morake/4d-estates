"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  History,
  MapPin,
  Plus,
  RotateCcw,
} from "lucide-react";
import { ThenjiweAvatar } from "@/components/BrandMarks";
import { BookViewingModal } from "./BookViewingModal";
import {
  formatZar,
  type BuyerChatRun,
  type BuyerConversation,
  type BuyerConversationState,
  type BuyerMessage,
  type BuyerProfile,
  type MatchedArtifactCard,
} from "@/lib/buyerTypes";

const BAR_DELAYS = ["0ms", "140ms", "280ms", "420ms"];

function draftKey(convId: string) {
  return `fd_buyer_pending_send:${convId}`;
}

function saveDraft(convId: string, text: string) {
  try {
    sessionStorage.setItem(draftKey(convId), text);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function loadDraft(convId: string): string | null {
  try {
    const val = sessionStorage.getItem(draftKey(convId));
    return val && val.trim() ? val : null;
  } catch {
    return null;
  }
}

function clearDraft(convId: string) {
  try {
    sessionStorage.removeItem(draftKey(convId));
  } catch {
    // Ignore storage errors
  }
}

function dedupeAppendMessage(list: BuyerMessage[], msg: BuyerMessage): BuyerMessage[] {
  if (list.some((m) => m.id === msg.id)) {
    return list;
  }
  return [...list, msg];
}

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

type StreamPhase = "connecting" | "thinking" | "searching" | "responding";

function normalizePhase(raw: unknown): StreamPhase {
  if (raw === "thinking" || raw === "searching" || raw === "responding") {
    return raw;
  }
  return "connecting";
}

export function BuyerDiscoverClient({
  buyer,
  initialConversations,
  initialConversationId,
  initialMessages,
  initialActiveRun = null,
  initialCanSend = true,
  initialPendingRetryMessageId = null,
  initialSavedIds,
  pinnedArtifactId = null,
}: {
  buyer: BuyerProfile;
  initialConversations: BuyerConversation[];
  initialConversationId: string | null;
  initialMessages: BuyerMessage[];
  initialActiveRun?: BuyerChatRun | null;
  initialCanSend?: boolean;
  initialPendingRetryMessageId?: string | null;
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
  const [mobilePortalEl, setMobilePortalEl] = useState<HTMLElement | null>(null);

  const initialIsRunning = initialActiveRun?.status === "running";
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(initialIsRunning);
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [streamPhase, setStreamPhase] = useState<StreamPhase | null>(
    initialIsRunning ? normalizePhase(initialActiveRun?.phase) : null
  );
  const [streamThought, setStreamThought] = useState(
    initialIsRunning ? initialActiveRun?.thought_text || "" : ""
  );
  const [streamReply, setStreamReply] = useState(
    initialIsRunning ? initialActiveRun?.partial_reply || "" : ""
  );
  const [showThoughtDetails, setShowThoughtDetails] = useState(false);
  const [pendingRetryMessageId, setPendingRetryMessageId] = useState<
    string | null
  >(
    initialPendingRetryMessageId ||
      (!initialCanSend && !initialIsRunning
        ? [...initialMessages].reverse().find((m) => m.role === "user")?.id || null
        : null)
  );
  const [retryError, setRetryError] = useState<string | null>(
    initialActiveRun?.status === "failed"
      ? initialActiveRun.error_message ||
          "Thenjiwe couldn't finish responding. Please retry."
      : initialPendingRetryMessageId
        ? "This message didn't receive a reply yet. Retry to continue."
        : null
  );
  const [localFailedSend, setLocalFailedSend] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookingCard, setBookingCard] = useState<MatchedArtifactCard | null>(null);
  const [activePinnedId, setActivePinnedId] = useState<string | null>(
    pinnedArtifactId
  );
  const [expandedFloorplan, setExpandedFloorplan] = useState<string | null>(null);
  const [expandedExterior, setExpandedExterior] = useState<Record<string, boolean>>({});

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const activeConvIdRef = useRef<string | null>(activeConvId);
  const mountedRef = useRef(true);
  const autoAttachedRef = useRef<string | null>(null);

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  useEffect(() => {
    mountedRef.current = true;
    setMobilePortalEl(document.getElementById("buyer-mobile-header-actions"));
    return () => {
      mountedRef.current = false;
      streamAbortRef.current?.abort();
    };
  }, []);

  // Restore any offline unsent draft for the active conversation
  useEffect(() => {
    if (!activeConvId || pendingRetryMessageId || sending) return;
    const saved = loadDraft(activeConvId);
    if (saved) {
      setLocalFailedSend(saved);
      setRetryError("This message wasn't sent. Check your connection and retry.");
    } else {
      setLocalFailedSend(null);
    }
  }, [activeConvId, pendingRetryMessageId, sending]);

  // Close history dropdown on outside click
  useEffect(() => {
    if (!showHistory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowHistory(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [
    messages.length,
    sending,
    streamPhase,
    streamThought,
    streamReply,
    pendingRetryMessageId,
    localFailedSend,
  ]);

  const initials = buyer.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  const isLocked =
    sending || Boolean(pendingRetryMessageId) || Boolean(localFailedSend);

  const resetStreamVisuals = useCallback(() => {
    setSending(false);
    setPendingUserText(null);
    setStreamPhase(null);
    setStreamThought("");
    setStreamReply("");
    setShowThoughtDetails(false);
  }, []);

  const syncConversationState = useCallback(
    async (convId: string): Promise<BuyerConversationState | null> => {
      try {
        const res = await fetch(
          `/api/buyer/conversations/${encodeURIComponent(convId)}/state`,
          { cache: "no-store" }
        );
        if (!res.ok) return null;
        return (await res.json()) as BuyerConversationState;
      } catch {
        return null;
      }
    },
    []
  );

  const consumeSseStream = useCallback(
    async (
      url: string,
      init: RequestInit,
      convId: string,
      userTextForTitle?: string,
      allowReattach = true
    ) => {
      streamAbortRef.current?.abort();
      const controller = new AbortController();
      streamAbortRef.current = controller;

      let settled = false;
      let sawUserMessage = false;
      let lastServerUserId: string | null = null;

      const isCurrent = () =>
        mountedRef.current &&
        !controller.signal.aborted &&
        activeConvIdRef.current === convId;

      const applyEvent = (evt: Record<string, unknown>) => {
        if (!isCurrent()) return;
        const type = evt.type;
        if (type === "user_message") {
          const msg = evt.message as BuyerMessage | undefined;
          if (msg) {
            sawUserMessage = true;
            lastServerUserId = msg.id;
            clearDraft(convId);
            setLocalFailedSend(null);
            setPendingUserText(null);
            setPendingRetryMessageId(null);
            setRetryError(null);
            setMessages((prev) => dedupeAppendMessage(prev, msg));
            if (userTextForTitle) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId && c.title === "New Search"
                    ? {
                        ...c,
                        title: userTextForTitle.slice(0, 48),
                        message_count: c.message_count + 1,
                      }
                    : c
                )
              );
            }
          }
        } else if (type === "snapshot") {
          const msg = evt.user_message as BuyerMessage | undefined;
          if (msg) {
            sawUserMessage = true;
            lastServerUserId = msg.id;
            clearDraft(convId);
            setLocalFailedSend(null);
            setPendingUserText(null);
            setMessages((prev) => dedupeAppendMessage(prev, msg));
          }
          setSending(true);
          setStreamPhase(normalizePhase(evt.phase));
          if (typeof evt.thought === "string") setStreamThought(evt.thought);
          if (typeof evt.reply === "string") setStreamReply(evt.reply);
        } else if (type === "status") {
          setSending(true);
          setStreamPhase(normalizePhase(evt.phase));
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
          settled = true;
          clearDraft(convId);
          setLocalFailedSend(null);
          setPendingRetryMessageId(null);
          setRetryError(null);
          setError(null);
          const userMsg = evt.user_message as BuyerMessage | undefined;
          const assistantMsg = evt.assistant_message as BuyerMessage | undefined;
          setMessages((prev) => {
            let next = prev;
            if (userMsg) next = dedupeAppendMessage(next, userMsg);
            if (assistantMsg) next = dedupeAppendMessage(next, assistantMsg);
            return next;
          });
          if (assistantMsg) {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? { ...c, message_count: Math.max(c.message_count, 2) }
                  : c
              )
            );
          }
          resetStreamVisuals();
        } else if (type === "error") {
          settled = true;
          const detail =
            typeof evt.detail === "string"
              ? evt.detail
              : "Thenjiwe couldn't finish responding. Please retry.";
          const retryable = Boolean(evt.retryable);
          const uid =
            typeof evt.user_message_id === "string"
              ? evt.user_message_id
              : lastServerUserId;
          resetStreamVisuals();
          if (retryable && uid) {
            setPendingRetryMessageId(uid);
            setRetryError(detail);
          } else {
            setError(detail);
          }
        } else if (type === "idle") {
          settled = true;
          resetStreamVisuals();
        }
      };

      const readResponse = async (res: Response) => {
        if (!res.body) {
          throw new Error("EMPTY_BODY");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";
          for (const block of parts) {
            for (const line of block.split("\n")) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const jsonText = trimmed.slice(5).trim();
              if (!jsonText) continue;
              try {
                applyEvent(JSON.parse(jsonText) as Record<string, unknown>);
              } catch {
                // Skip malformed frame
              }
            }
          }
        }
        if (buffer.trim()) {
          for (const line of buffer.split("\n")) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const jsonText = trimmed.slice(5).trim();
            if (!jsonText) continue;
            try {
              applyEvent(JSON.parse(jsonText) as Record<string, unknown>);
            } catch {
              // Skip malformed frame
            }
          }
        }
      };

      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        if (!isCurrent()) return;

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (res.status === 409) {
            // Server already has a running or pending message — sync truth from backend
            const state = await syncConversationState(convId);
            if (!isCurrent()) return;
            if (state) {
              setMessages(state.messages);
              if (state.active_run?.status === "running") {
                setPendingUserText(null);
                setSending(true);
                setStreamPhase(normalizePhase(state.active_run.phase));
                setStreamThought(state.active_run.thought_text || "");
                setStreamReply(state.active_run.partial_reply || "");
                if (allowReattach) {
                  await consumeSseStream(
                    `/api/buyer/conversations/${encodeURIComponent(convId)}/stream`,
                    { method: "GET", headers: { Accept: "text/event-stream" } },
                    convId,
                    undefined,
                    true
                  );
                  return;
                }
              } else if (state.pending_retry_message_id) {
                resetStreamVisuals();
                setPendingRetryMessageId(state.pending_retry_message_id);
                setRetryError(
                  state.active_run?.error_message ||
                    data.detail ||
                    "Retry your pending message before sending another."
                );
                return;
              }
            }
            resetStreamVisuals();
            setError(
              data.detail ||
                "Wait for Thenjiwe to finish before sending another message."
            );
            return;
          }

          resetStreamVisuals();
          if (userTextForTitle && !sawUserMessage) {
            saveDraft(convId, userTextForTitle);
            setLocalFailedSend(userTextForTitle);
            setRetryError(
              data.detail || "Thenjiwe could not receive your message. Please retry."
            );
          } else {
            setError(data.detail || "Thenjiwe could not respond right now.");
          }
          return;
        }

        await readResponse(res);
      } catch {
        if (!isCurrent()) return;
        // Network drop — fall through to re-attach / state reconciliation
      }

      if (!isCurrent() || settled) return;

      // Stream closed early before done/error — re-attach automatically up to 3 times
      if (allowReattach) {
        for (let attempt = 1; attempt <= 3; attempt++) {
          if (!isCurrent() || settled) return;
          try {
            const reRes = await fetch(
              `/api/buyer/conversations/${encodeURIComponent(convId)}/stream`,
              {
                method: "GET",
                headers: { Accept: "text/event-stream" },
                signal: controller.signal,
              }
            );
            if (!isCurrent()) return;
            if (reRes.ok) {
              await readResponse(reRes);
              if (settled) return;
            }
          } catch {
            if (!isCurrent()) return;
          }
          await new Promise((r) => setTimeout(r, 800 * attempt));
        }
      }

      // Final reconciliation against durable SQLite state
      if (!isCurrent() || settled) return;
      const finalState = await syncConversationState(convId);
      if (!isCurrent()) return;
      if (finalState) {
        setMessages(finalState.messages);
        if (finalState.active_run?.status === "running") {
          setSending(true);
          setStreamPhase(normalizePhase(finalState.active_run.phase));
          setStreamThought(finalState.active_run.thought_text || "");
          setStreamReply(finalState.active_run.partial_reply || "");
          return;
        }
        resetStreamVisuals();
        if (finalState.pending_retry_message_id) {
          setPendingRetryMessageId(finalState.pending_retry_message_id);
          setRetryError(
            finalState.active_run?.error_message ||
              "Connection was interrupted before Thenjiwe finished. Please retry."
          );
          return;
        }
        return;
      }

      // Still offline before backend acknowledged user_message
      resetStreamVisuals();
      if (userTextForTitle && !sawUserMessage) {
        saveDraft(convId, userTextForTitle);
        setLocalFailedSend(userTextForTitle);
        setRetryError(
          "Connection dropped before sending. Your message is saved — retry when back online."
        );
      } else {
        setError("Connection was interrupted. Please refresh to check status.");
      }
    },
    [resetStreamVisuals, syncConversationState]
  );

  // Auto-attach to an in-flight backend run on initial page load / refresh
  useEffect(() => {
    if (
      initialActiveRun?.status === "running" &&
      initialConversationId &&
      autoAttachedRef.current !== initialActiveRun.id
    ) {
      autoAttachedRef.current = initialActiveRun.id;
      void consumeSseStream(
        `/api/buyer/conversations/${encodeURIComponent(initialConversationId)}/stream`,
        { method: "GET", headers: { Accept: "text/event-stream" } },
        initialConversationId,
        undefined,
        true
      );
    }
  }, [initialActiveRun, initialConversationId, consumeSseStream]);

  const ensureConversation = async (): Promise<string | null> => {
    if (activeConvId) return activeConvId;
    const res = await fetch("/api/buyer/conversations", { method: "POST" });
    if (!res.ok) return null;
    const conv = (await res.json()) as BuyerConversation;
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    activeConvIdRef.current = conv.id;
    return conv.id;
  };

  const handleNewConversation = async () => {
    streamAbortRef.current?.abort();
    setError(null);
    setRetryError(null);
    setPendingRetryMessageId(null);
    setLocalFailedSend(null);
    setActivePinnedId(null);
    resetStreamVisuals();
    const res = await fetch("/api/buyer/conversations", { method: "POST" });
    if (res.ok) {
      const conv = (await res.json()) as BuyerConversation;
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv.id);
      activeConvIdRef.current = conv.id;
      setMessages([]);
      setShowHistory(false);
      inputRef.current?.focus();
    }
  };

  const handleSwitchConversation = async (convId: string) => {
    streamAbortRef.current?.abort();
    setError(null);
    setRetryError(null);
    setPendingRetryMessageId(null);
    setLocalFailedSend(null);
    resetStreamVisuals();
    setActiveConvId(convId);
    activeConvIdRef.current = convId;
    setShowHistory(false);

    const state = await syncConversationState(convId);
    if (!state || activeConvIdRef.current !== convId) return;

    setMessages(state.messages);
    if (state.active_run?.status === "running") {
      setSending(true);
      setStreamPhase(normalizePhase(state.active_run.phase));
      setStreamThought(state.active_run.thought_text || "");
      setStreamReply(state.active_run.partial_reply || "");
      void consumeSseStream(
        `/api/buyer/conversations/${encodeURIComponent(convId)}/stream`,
        { method: "GET", headers: { Accept: "text/event-stream" } },
        convId,
        undefined,
        true
      );
    } else if (state.pending_retry_message_id) {
      setPendingRetryMessageId(state.pending_retry_message_id);
      setRetryError(
        state.active_run?.error_message ||
          "This message didn't receive a reply yet. Retry to continue."
      );
    }
  };

  const sendMessage = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (cleaned.length < 1 || isLocked) return;
    setError(null);
    setRetryError(null);
    setLocalFailedSend(null);
    setInput("");
    setSending(true);
    setPendingUserText(cleaned);
    setStreamPhase("connecting");
    setStreamThought("");
    setStreamReply("");
    setShowThoughtDetails(false);

    let convId: string | null = null;
    try {
      convId = await ensureConversation();
      if (!convId) {
        resetStreamVisuals();
        setError("Could not start a conversation. Please try again.");
        setInput(cleaned);
        return;
      }
      saveDraft(convId, cleaned);
      await consumeSseStream(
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
        },
        convId,
        cleaned,
        true
      );
    } catch {
      resetStreamVisuals();
      if (convId) {
        saveDraft(convId, cleaned);
        setLocalFailedSend(cleaned);
        setRetryError("Connection failed while sending. Retry when back online.");
      } else {
        setError("Network error while sending message.");
        setInput(cleaned);
      }
    }
  };

  const handleRetryPending = async () => {
    if (!activeConvId || sending) return;
    if (localFailedSend && !pendingRetryMessageId) {
      const text = localFailedSend;
      setLocalFailedSend(null);
      setRetryError(null);
      setSending(true);
      setPendingUserText(text);
      setStreamPhase("connecting");
      setStreamThought("");
      setStreamReply("");
      setShowThoughtDetails(false);
      await consumeSseStream(
        `/api/buyer/conversations/${encodeURIComponent(activeConvId)}/messages/stream`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({
            content: text,
            pinned_artifact_id: activePinnedId,
          }),
        },
        activeConvId,
        text,
        true
      );
      return;
    }

    if (!pendingRetryMessageId) return;
    setError(null);
    setRetryError(null);
    setSending(true);
    setStreamPhase("connecting");
    setStreamThought("");
    setStreamReply("");
    setShowThoughtDetails(false);

    await consumeSseStream(
      `/api/buyer/conversations/${encodeURIComponent(activeConvId)}/retry`,
      {
        method: "POST",
        headers: {
          Accept: "text/event-stream",
        },
      },
      activeConvId,
      undefined,
      true
    );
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

  const historyDropdown = showHistory ? (
    <>
      <div
        className="fixed inset-0 z-30"
        onClick={() => setShowHistory(false)}
        aria-hidden="true"
      />
      <div className="fixed right-4 top-14 z-40 w-72 rounded-[14px] border border-[#2A2A2E] bg-[#161618] p-2 shadow-2xl lg:absolute lg:right-0 lg:top-12">
        <p className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
          Recent Searches
        </p>
        <div className="mt-1 max-h-60 space-y-0.5 overflow-y-auto">
          {conversations.map((conv) => (
            <button
              key={conv.id}
              type="button"
              onClick={() => void handleSwitchConversation(conv.id)}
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
    </>
  ) : null;

  const isEmptyThread =
    messages.length === 0 && !pendingUserText && !localFailedSend;

  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col">
      {/* Desktop Floating Actions (scroll with viewport) */}
      <div className="pointer-events-none sticky top-4 z-30 hidden justify-end lg:flex">
        <div className="pointer-events-auto relative inline-flex items-center gap-1.5 rounded-[12px] border border-[#2A2A2E] bg-[#161618] p-1 shadow-xl">
          {conversations.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((p) => !p)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-transparent px-3 text-[12.5px] font-medium text-[#E4E4E7] transition-colors hover:bg-[#1F1F22]"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>History</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleNewConversation()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[#2A2A2E] bg-[#1F1F22] px-3 text-[12.5px] font-semibold text-[#F4F4F5] transition-colors hover:border-[#C86D51]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Chat</span>
          </button>
          {historyDropdown}
        </div>
      </div>

      {/* Mobile Navbar Actions (injected before burger menu via portal) */}
      {mobilePortalEl &&
        createPortal(
          <>
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((p) => !p)}
                aria-label="Conversation history"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] text-[#F4F4F5]"
              >
                <History className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleNewConversation()}
              aria-label="New conversation"
              className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] px-2.5 text-[12px] font-semibold text-[#F4F4F5]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </button>
          </>,
          mobilePortalEl
        )}
      {mobilePortalEl && showHistory && <div className="lg:hidden">{historyDropdown}</div>}

      {/* Chat Thread */}
      <div className="flex-1 space-y-6 pb-6 pt-2 lg:pt-4">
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

        {isEmptyThread ? (
          <div className="mx-auto flex min-h-[55vh] max-w-2xl flex-col items-center justify-center py-12 text-center">
            <ThenjiweAvatar size="lg" />
            <h1 className="mt-4 font-display text-[22px] font-bold tracking-[-0.02em] text-[#F4F4F5] sm:text-[26px]">
              Describe the life you want to live.
            </h1>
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
                !isLocked &&
                msg.id === lastAssistantId &&
                msg.follow_ups.length > 0;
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
                        const showingExterior = Boolean(
                          expandedExterior[card.artifact_id]
                        );
                        const roomsToShow =
                          showingExterior && card.exterior_url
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

                            <div className="p-4">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="font-display text-[16px] font-bold text-[#F4F4F5]">
                                    {card.title}
                                  </h3>
                                  <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#A1A1AA]">
                                    <MapPin
                                      className="h-3.5 w-3.5 text-[#C86D51]"
                                      aria-hidden="true"
                                    />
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
                                  <ArrowRight
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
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
                                  <Bookmark
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {isSaved
                                      ? "Saved to Shortlist"
                                      : "Save to Shortlist"}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {showFollowUps && (
                      <div className="flex flex-wrap gap-2">
                        {msg.follow_ups.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={isLocked}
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

        {/* Offline / Unsent Draft User Bubble */}
        {!sending && localFailedSend && !pendingRetryMessageId && (
          <div className="flex items-start justify-end gap-3">
            <div className="max-w-[82%] rounded-2xl rounded-tr-sm border border-[#2A2A2E] bg-[#1F1F22] px-4 py-3 text-[14px] leading-relaxed text-[#F4F4F5]">
              {localFailedSend}
            </div>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3F3F46] bg-[#27272A] font-display text-[11px] font-bold text-[#F4F4F5]">
              {initials || "AM"}
            </span>
          </div>
        )}

        {/* Retry Card (persisted unanswered message or offline draft) */}
        {!sending && (pendingRetryMessageId || localFailedSend) && (
          <div className="flex items-start gap-3">
            <ThenjiweAvatar size="md" className="mt-0.5" />
            <div className="max-w-xl rounded-[16px] border border-[#2A2A2E] bg-[#161618] p-4">
              <p className="text-[13.5px] leading-relaxed text-[#E4E4E7]">
                {retryError ||
                  "This message didn't get a reply yet. Retry to continue."}
              </p>
              <button
                type="button"
                onClick={() => void handleRetryPending()}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#C86D51] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#B55E44]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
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
            disabled={isLocked}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              sending
                ? "Waiting for Thenjiwe..."
                : pendingRetryMessageId || localFailedSend
                  ? "Retry your pending message to continue..."
                  : "Describe your ideal home..."
            }
            aria-label="Describe your ideal home"
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLocked || input.trim().length < 1}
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
