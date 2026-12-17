"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUp, ChevronDown, RotateCcw, User } from "lucide-react";
import { TakatsoAvatar } from "./BrandMarks";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const OPENING_MESSAGE: ChatMessage = {
  id: "takatso-welcome",
  role: "assistant",
  content:
    "Hi, I'm Takatso. Most About pages make you scroll through a company's life story just to figure out what they do. Ask me whatever you actually want to know — whether you're looking for a home, selling one, or just curious.",
};

const STARTER_PROMPTS = [
  "What is 4D Estates in one sentence?",
  "How does this work for buyers?",
  "What do realtors actually get?",
  "Why is it called 4D?",
  "How do I join the early access?",
];

function CubeWireframeIcon({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 4L34 12V28L20 36L6 28V12L20 4Z"
        stroke="#18181B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M6 12L20 20L34 12M20 20V36"
        stroke="#18181B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M20 4V20M6 28L20 20L34 28"
        stroke="#71717A"
        strokeWidth="1"
        strokeDasharray="2.5 2.5"
      />
    </svg>
  );
}

export function AboutChatClient() {
  const [messages, setMessages] = useState<ChatMessage[]>([OPENING_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasUserStarted = messages.some((m) => m.role === "user");

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text.slice(0, 400),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    // Exclude the static client opening greeting so Gemini treats the user's question cleanly.
    const apiPayloadMessages = nextMessages
      .filter((m) => m.id !== OPENING_MESSAGE.id)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const response = await fetch("/api/about-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiPayloadMessages }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
      };

      const replyText =
        typeof data.reply === "string" && data.reply.trim()
          ? data.reply.trim()
          : "I'm getting a lot of questions right now—please try again in a moment, or head straight to the Early Access form on our home page.";

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: replyText,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content:
            "I'm getting a lot of questions right now—please try again in a moment, or head straight to the Early Access form on our home page.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    if (isLoading) return;
    setMessages([OPENING_MESSAGE]);
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <section className="bg-canvas py-10 sm:py-14">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-10">
        {/* Minimal Header Framing */}
        <div className="max-w-[760px]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-terracotta">
            ABOUT 4D ESTATES
          </p>
          <h1 className="mt-2.5 font-display text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[38px] lg:text-[44px]">
            Don’t read our story. Just ask.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-secondary sm:text-[16px]">
            No manifesto or walls of text. Ask Takatso what we’re building, how
            it works for you, or why we built it.
          </p>
        </div>

        {/* Main 2-Column Layout */}
        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Column: Live Takatso Chat Interface + SEO Accordion */}
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-[24px] border border-subtle bg-surface shadow-[0_20px_40px_-12px_rgba(24,24,27,0.08)]">
              {/* Chat Card Header */}
              <div className="flex items-center justify-between gap-3 border-b border-subtle/80 px-4 py-3.5 sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <TakatsoAvatar size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold tracking-tight text-ink sm:text-[15px]">
                      Takatso — Real Estate Intelligence
                    </p>
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-secondary">
                      <span
                        className="h-2 w-2 rounded-full bg-[#22C55E]"
                        aria-hidden="true"
                      />
                      <span>Online &amp; Active</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {hasUserStarted && (
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={isLoading}
                      aria-label="Start a new conversation"
                      className="inline-flex items-center gap-1 rounded-full border border-subtle bg-canvas px-2.5 py-1 text-[11.5px] font-medium text-secondary transition-colors hover:border-terracotta/40 hover:text-ink disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>
                  )}

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium ${
                      isLoading
                        ? "border-terracotta/30 bg-[#FDF8F6] text-terracotta"
                        : "border-subtle bg-surface-muted/70 text-secondary"
                    }`}
                  >
                    {isLoading && (
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-terracotta"
                        aria-hidden="true"
                      />
                    )}
                    <span>{isLoading ? "Thinking..." : "Ask anything"}</span>
                  </span>
                </div>
              </div>

              {/* Messages Thread */}
              <div
                ref={scrollContainerRef}
                className="min-h-[340px] max-h-[500px] space-y-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6"
              >
                {messages.map((msg, idx) => (
                  <motion.div
                    key={msg.id}
                    initial={idx === 0 ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    className={`flex items-start gap-3 ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <TakatsoAvatar size="sm" className="mt-0.5" />
                    )}

                    <div
                      className={
                        msg.role === "user"
                          ? "max-w-[85%] rounded-2xl rounded-tr-sm border border-subtle/60 bg-surface-muted px-4 py-2.5 text-[14.5px] leading-relaxed text-ink"
                          : "max-w-[90%] text-[14.5px] leading-relaxed text-ink whitespace-pre-line sm:text-[15px]"
                      }
                    >
                      {msg.content}
                    </div>

                    {msg.role === "user" && (
                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-subtle bg-canvas text-secondary">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </motion.div>
                ))}

                {/* Starter Prompt Chips (collapsed once user sends first message) */}
                {!hasUserStarted && (
                  <div
                    className="flex flex-wrap gap-2 pl-10 pt-1"
                    role="group"
                    aria-label="Suggested questions for Takatso"
                  >
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isLoading}
                        onClick={() => sendMessage(prompt)}
                        className="rounded-full border border-subtle bg-surface-muted/80 px-3.5 py-1.5 text-left text-[12.5px] font-medium text-secondary transition-colors hover:border-terracotta/50 hover:bg-surface hover:text-ink disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Generating Indicator */}
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3"
                  >
                    <TakatsoAvatar size="sm" />
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-canvas px-3.5 py-2">
                      {[0, 1, 2].map((dot) => (
                        <motion.span
                          key={dot}
                          className="h-1.5 w-1.5 rounded-full bg-terracotta"
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{
                            duration: 0.9,
                            repeat: Infinity,
                            delay: dot * 0.2,
                          }}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Message Input Bar + Privacy Notice */}
              <div className="border-t border-subtle bg-canvas/35 px-4 py-4 sm:px-6">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage(input);
                  }}
                  className="flex items-center gap-2 rounded-full border border-subtle bg-surface py-1.5 pl-4 pr-1.5 shadow-2xs transition-colors focus-within:border-terracotta focus-within:ring-2 focus-within:ring-terracotta/15"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    maxLength={400}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask Takatso about 4D Estates..."
                    aria-label="Ask Takatso about 4D Estates"
                    disabled={isLoading}
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-ink placeholder:text-muted focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !input.trim()}
                    aria-label="Send message"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta text-white transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>

                <p className="mt-2.5 text-center text-[11.5px] leading-snug text-muted">
                  Prototype preview powered by AI. Please do not share sensitive
                  personal details such as ID numbers or financial information.
                </p>
              </div>
            </div>

            {/* SEO & Skimmer Fallback Accordion (collapsed by default, semantic DOM content) */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-subtle bg-surface/75">
              <button
                type="button"
                onClick={() => setSummaryOpen((prev) => !prev)}
                aria-expanded={summaryOpen}
                aria-controls="about-summary-panel"
                className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-muted/50"
              >
                <span>Prefer the 30-second text summary?</span>
                <ChevronDown
                  className={`h-4 w-4 text-secondary transition-transform duration-200 ${
                    summaryOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div
                id="about-summary-panel"
                className={summaryOpen ? "block border-t border-subtle/80 px-5 py-4" : "sr-only"}
              >
                <p className="text-[14px] leading-relaxed text-secondary">
                  <strong className="font-semibold text-ink">4D Estates</strong>{" "}
                  is an agentic real estate platform that replaces clunky
                  property directories and rigid search filters with
                  conversation. Buyers tell{" "}
                  <strong className="font-semibold text-ink">Takatso</strong>
                  —our AI agent—what they want in plain language; she matches
                  the right homes, shows priority rooms first, and books
                  viewings automatically. Realtors submit their Property
                  Artifacts once and receive briefed viewing appointments with
                  high-intent buyers directly in their calendar—focusing on
                  closing, not chasing.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: At a Glance Card */}
          <aside className="rounded-[24px] border border-subtle bg-surface/85 p-6 shadow-[0_12px_32px_-16px_rgba(24,24,27,0.06)] lg:col-span-4">
            <CubeWireframeIcon className="h-9 w-9" />

            <h2 className="mt-4 font-display text-[18px] font-bold tracking-tight text-ink">
              At a Glance
            </h2>

            <ul className="mt-4 space-y-3 text-[13.5px] leading-snug text-secondary">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-ink">Platform:</strong>{" "}
                  Agentic Real Estate Platform
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-ink">Intelligence:</strong>{" "}
                  Powered by Takatso (Sesotho/Setswana: “Desire”)
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-ink">For Buyers:</strong>{" "}
                  Conversation replaces search grids
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-ink">For Realtors:</strong>{" "}
                  Property Artifacts replace cold leads
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-semibold text-ink">Stage:</strong>{" "}
                  Onboarding Early Evaluation Cohort
                </span>
              </li>
            </ul>

            <Link
              href="/#evaluation-cohort"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-terracotta bg-surface px-4 py-2.5 text-[13.5px] font-semibold text-terracotta transition-colors hover:bg-[#FDF8F6] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            >
              <span>Request Evaluation Access</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </div>
    </section>
  );
}
