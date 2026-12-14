"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { LogoLockup } from "./BrandMarks";

const EXPERIENCE_ITEMS = [
  { label: "01 — Point", desc: "Location and coordinates", href: "#dimensions" },
  { label: "02 — Shape", desc: "Layout and dimensions", href: "#dimensions" },
  { label: "03 — Space", desc: "Physical experience", href: "#dimensions" },
  { label: "04 — Intelligence", desc: "Takatso understands", href: "#dimensions" },
];

export function Navbar() {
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

  const navigateTo = (href: string) => {
    setDropdownOpen(false);
    setMobileOpen(false);
    const id = href.replace("#", "");
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-50 h-20 border-b border-subtle bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6 lg:px-12">
        {/* Left: Logo + Divider */}
        <div className="flex items-center">
          <a
            href="#hero-demo"
            className="inline-flex items-center text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-md"
            aria-label="4D Estates home"
          >
            <LogoLockup className="h-8 w-auto sm:h-9" />
          </a>
          <div className="ml-6 hidden h-7 w-px bg-[#D4D4D8] lg:block" aria-hidden="true" />
        </div>

        {/* Center Navigation Links */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary Navigation">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
              aria-haspopup="true"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink transition-colors hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-md px-1 py-1"
            >
              <span>The 4D Experience</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-secondary transition-transform duration-200 ${
                  dropdownOpen ? "rotate-180" : ""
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

          <a
            href="#buyers"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("#buyers");
            }}
            className="text-[14px] font-medium text-secondary transition-colors hover:text-ink"
          >
            Discover Properties
          </a>
          <a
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
            Takatso AI
          </a>
          <a
            href="#footer"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("#footer");
            }}
            className="text-[14px] font-medium text-secondary transition-colors hover:text-ink"
          >
            About
          </a>
        </nav>

        {/* Right CTA & Mobile Menu Toggle */}
        <div className="flex items-center gap-3">
          <a
            href="#evaluation-cohort"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("#evaluation-cohort");
            }}
            className="inline-flex items-center gap-2 rounded-full bg-terracotta px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-all hover:bg-terracotta-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <span>Get Early Access</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-subtle bg-surface text-ink transition-colors hover:bg-surface-muted lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-b border-subtle bg-canvas/95 px-6 py-4 backdrop-blur-md lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            <a
              href="#dimensions"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#dimensions");
              }}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-surface-muted"
            >
              The 4D Experience
            </a>
            <a
              href="#buyers"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#buyers");
              }}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
            >
              Discover Properties
            </a>
            <a
              href="#realtors"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#realtors");
              }}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
            >
              For Realtors
            </a>
            <a
              href="#hero-demo"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#hero-demo");
              }}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
            >
              Takatso AI
            </a>
            <a
              href="#footer"
              onClick={(e) => {
                e.preventDefault();
                navigateTo("#footer");
              }}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-secondary hover:bg-surface-muted hover:text-ink"
            >
              About
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
