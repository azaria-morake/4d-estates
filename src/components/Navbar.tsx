"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  MessageCircle,
  X,
} from "lucide-react";
import { LogoLockup, SocialIcons, SouthAfricaFlag } from "./BrandMarks";
import type { CohortRole } from "@/lib/analytics";

const EXPERIENCE_ITEMS = [
  { label: "01 — Intention", desc: "Describe your ideal life", href: "#dimensions" },
  { label: "02 — Match", desc: "Skip the listing grid", href: "#dimensions" },
  { label: "03 — Evidence", desc: "Inspect what matters first", href: "#dimensions" },
  { label: "04 — Appointment", desc: "Walk in, already understood", href: "#dimensions" },
];

const MOBILE_NAV_ITEMS = [
  { num: "01", label: "How It Works", href: "#dimensions", isAgentic: false },
  { num: "02", label: "Discover Properties", href: "/discover", isAgentic: false },
  { num: "05", label: "About 4D Estates", href: "/about", isAgentic: false },
];

export function Navbar({
  onSelectCohortRole,
  onStartConversation,
}: {
  onSelectCohortRole?: (role: CohortRole) => void;
  onStartConversation?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      document.body.style.overflow = "";
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const navigateTo = (href: string) => {
    setDropdownOpen(false);
    setMobileOpen(false);
    if (href.startsWith("/")) {
      router.push(href);
      return;
    }
    if (pathname !== "/") {
      router.push(`/${href}`);
      return;
    }
    const id = href.replace("#", "");
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleCohortAction = (role: CohortRole) => {
    setMobileOpen(false);
    if (onSelectCohortRole) {
      onSelectCohortRole(role);
    } else {
      navigateTo("#evaluation-cohort");
    }
  };

  const handleStartChat = () => {
    setMobileOpen(false);
    if (onStartConversation) {
      onStartConversation();
    } else {
      navigateTo("#hero-demo");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 h-16 border-b border-subtle bg-canvas/85 backdrop-blur-md lg:h-20">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-12">
          {/* Left: Logo */}
          <div className="flex items-center">
            <Link
              href="/"
              onClick={(e) => {
                if (pathname === "/") {
                  e.preventDefault();
                  navigateTo("#hero-demo");
                }
              }}
              className="inline-flex items-center text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-md"
              aria-label="4D Estates home"
            >
              <LogoLockup className="h-7 w-auto sm:h-8 lg:h-9" />
            </Link>
          </div>

          {/* Right: Desktop Navigation Links + CTA + Mobile Menu Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3 lg:gap-7">
            <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary Navigation">
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="true"
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink transition-colors hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-md px-1 py-1"
                >
                  <span>How It Works</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-secondary transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""
                      }`}
                  />
                </button>

                {dropdownOpen && (
                  <div
                    className="absolute left-0 top-full mt-3 w-72 rounded-2xl border border-subtle bg-surface p-2 shadow-[0_18px_40px_-12px_rgba(24,24,27,0.16)]"
                    role="menu"
                  >
                    {EXPERIENCE_ITEMS.map((item) => (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(item.href);
                        }}
                        role="menuitem"
                        className="flex flex-col rounded-xl px-3.5 py-2.5 transition-colors hover:bg-surface-muted"
                      >
                        <span className="font-mono text-[11px] font-semibold tracking-wider text-terracotta">
                          {item.label}
                        </span>
                        <span className="text-[13px] font-medium text-ink">{item.desc}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <Link
                href="/discover"
                className={`relative py-1 text-[14px] transition-colors ${pathname === "/discover"
                  ? "font-semibold text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:bg-ink"
                  : "font-medium text-secondary hover:text-ink"
                  }`}
              >
                Discover Properties
              </Link>
              {/*            <a
              href="#realtors"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#realtors");
              }}
              className="text-[14px] font-medium text-secondary transition-colors hover:text-ink"
            >
              For Realtors
            </a>
            <a
              href="#hero-demo"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#hero-demo");
              }}
              className="text-[14px] font-medium text-secondary transition-colors hover:text-ink"
            >
              Thenjiwe AI
            </a> */}
              <Link
                href="/about"
                className={`relative py-1 text-[14px] transition-colors ${pathname === "/about"
                  ? "font-semibold text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:bg-ink"
                  : "font-medium text-secondary hover:text-ink"
                  }`}
              >
                About
              </Link>
            </nav>

            {/* CTA & Mobile Menu Toggle */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <a
                href="#evaluation-cohort"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo("#evaluation-cohort");
                }}
                className={`inline-flex items-center gap-2 rounded-full bg-terracotta font-semibold text-white shadow-xs transition-all hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${mobileOpen
                  ? "px-4 py-2 text-[13px] sm:px-5 sm:py-2.5 sm:text-[13.5px]"
                  : "px-4 py-2 text-[13px] sm:px-5 sm:py-2.5 sm:text-[13.5px]"
                  }`}
              >
                {mobileOpen ? (
                  <>
                    <span>Get Early Access</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">Get Access</span>
                    <span className="hidden sm:inline">Get Early Access</span>
                    <ArrowRight className="hidden h-3.5 w-3.5 sm:inline" aria-hidden="true" />
                  </>
                )}
              </a>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors lg:hidden ${mobileOpen
                  ? "border border-subtle bg-canvas hover:bg-surface-muted"
                  : "hover:bg-surface-muted/70"
                  }`}
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <span className="flex flex-col items-end gap-[5px]" aria-hidden="true">
                    <span className="h-[1.8px] w-5 rounded-full bg-ink" />
                    <span className="h-[1.8px] w-5 rounded-full bg-ink" />
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Full-Screen Frosted Menu Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto bg-ink/40 p-4 backdrop-blur-xs lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="mx-auto max-w-md rounded-[28px] border border-subtle bg-[#FAF9F7] p-6 shadow-2xl"
            >
              {/* Navigation & Platform */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary">
                  NAVIGATION &amp; PLATFORM
                </p>

                <div className="mt-3 inline-flex items-center rounded-full border border-subtle bg-surface-muted/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">
                  <span>THENJIWE AI — ONLINE &amp; ACTIVE</span>
                </div>

                <nav className="mt-5 space-y-1" aria-label="Mobile Navigation Links">
                  {MOBILE_NAV_ITEMS.map((item) => (
                    <a
                      key={item.num}
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(item.href);
                      }}
                      className="flex items-center justify-between rounded-xl px-1.5 py-2.5 text-ink transition-colors hover:bg-surface-muted/70"
                    >
                      <span className="flex items-center gap-3.5">
                        <span className="font-mono text-[13px] font-medium text-muted">
                          {item.num}
                        </span>
                        <span className="font-display text-[19px] font-semibold tracking-tight text-ink">
                          {item.label}
                        </span>
                        {item.isAgentic && (
                          <span className="rounded-full bg-terracotta px-3 py-0.5 text-[12px] font-semibold text-white shadow-[0_6px_16px_-4px_rgba(200,109,81,0.55)]">
                            Agentic
                          </span>
                        )}
                      </span>
                      {!item.isAgentic && (
                        <ArrowRight className="h-4 w-4 text-ink/75" aria-hidden="true" />
                      )}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="my-6 border-t border-subtle" />

              {/* Evaluation & Inquiries */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary">
                  EVALUATION &amp; INQUIRIES
                </p>

                <div className="mt-3.5 space-y-3">
                  <button
                    type="button"
                    onClick={() => handleCohortAction("realtor")}
                    className="flex w-full items-center gap-3 text-left text-[15px] font-medium text-ink transition-colors hover:text-terracotta"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-ink/75" aria-hidden="true" />
                    <span>Apply for Realtor Cohort</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCohortAction("home_seeker")}
                    className="flex w-full items-center gap-3 text-left text-[15px] font-medium text-ink transition-colors hover:text-terracotta"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-ink/75" aria-hidden="true" />
                    <span>Join Buyer Waitlist</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCohortAction("realtor")}
                    className="flex w-full items-center gap-3 text-left text-[15px] font-medium text-ink transition-colors hover:text-terracotta"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-ink/75" aria-hidden="true" />
                    <span>Partner with 4D Estates</span>
                  </button>

                  <Link
                    href="/buyer/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center gap-3 text-left text-[15px] font-medium text-ink transition-colors hover:text-terracotta"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-ink/75" aria-hidden="true" />
                    <span>Buyer Portal Sign In</span>
                  </Link>

                  <Link
                    href="/realtor/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center gap-3 text-left text-[15px] font-semibold text-terracotta transition-colors hover:text-terracotta-hover"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Realtor Portal Sign In</span>
                  </Link>
                </div>
              </div>

              {/* Ask Thenjiwe Anything Card */}
              <div className="mt-6 rounded-2xl border border-terracotta/25 bg-[#F9EAE4]/70 p-4">
                <p className="font-display text-[17px] font-bold text-ink">
                  Ask Thenjiwe Anything
                </p>
                <p className="mt-1 text-[13.5px] text-secondary">
                  Ready to translate your intention to result.
                </p>
                <button
                  type="button"
                  onClick={handleStartChat}
                  className="mt-3.5 inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-terracotta-hover"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Start Chatting Now</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Menu Footer */}
              <div className="mt-6">
                <p className="text-[12.5px] italic leading-relaxed text-secondary">
                  The first three dimensions show you the house. The fourth
                  dimension makes it yours.
                </p>

                <div className="mt-4">
                  <SocialIcons className="gap-4" />
                </div>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-subtle bg-surface-muted/70 px-3.5 py-1.5 text-[12px] text-secondary">
                  <span>Built for a smarter, safer South Africa.</span>
                  <SouthAfricaFlag className="h-3.5 w-5 shrink-0" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
