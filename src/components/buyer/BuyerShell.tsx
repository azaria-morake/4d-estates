"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Calendar,
  Compass,
  LogOut,
  Menu,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { LogoLockup } from "@/components/BrandMarks";
import type { BuyerProfile } from "@/lib/buyerTypes";

export function BuyerShell({
  buyer,
  activeViewingsCount,
  children,
}: {
  buyer: BuyerProfile;
  activeViewingsCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    {
      href: "/buyer",
      label: "Discover",
      icon: Compass,
      badge: null,
      active: pathname === "/buyer",
    },
    {
      href: "/buyer/shortlist",
      label: "Saved & Shortlist",
      icon: Bookmark,
      badge: null,
      active: pathname.startsWith("/buyer/shortlist"),
    },
    {
      href: "/buyer/viewings",
      label: "Viewings",
      icon: Calendar,
      badge: activeViewingsCount > 0 ? activeViewingsCount : null,
      active: pathname.startsWith("/buyer/viewings"),
    },
    {
      href: "/buyer/settings",
      label: "Preferences & Profile",
      icon: SlidersHorizontal,
      badge: null,
      active: pathname.startsWith("/buyer/settings"),
    },
  ];

  const initials = buyer.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/buyer/auth/logout", { method: "POST" });
      router.push("/buyer/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#141416] text-[#F4F4F5]">
      <div>
        <div className="px-5 pb-4 pt-6">
          <Link
            href="/buyer"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center text-[#F4F4F5]"
            aria-label="4D Estates Buyer Portal"
          >
            <LogoLockup className="h-7 w-auto" />
          </Link>
          <p className="mt-4 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#71717A]">
            BUYER PORTAL
          </p>
        </div>

        <nav className="space-y-1 px-3 py-2" aria-label="Buyer dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-[13.5px] transition-colors ${
                  item.active
                    ? "border border-[#C86D51] bg-[#C86D51] font-semibold text-white"
                    : "border border-transparent font-medium text-[#A1A1AA] hover:bg-[#1F1F22] hover:text-[#F4F4F5]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      item.active ? "text-white" : "text-[#A1A1AA]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && (
                  <span
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                      item.active
                        ? "bg-[#141416] text-white"
                        : "bg-[#C86D51] text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-[#26262A] p-4 space-y-2.5">
        <div className="flex items-center gap-3 rounded-[12px] border border-[#26262A] bg-[#19191C] px-3 py-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3F3F46] bg-[#27272A] font-display text-[11.5px] font-bold text-[#F4F4F5]">
            {initials || "4D"}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#F4F4F5]">
              {buyer.full_name}
            </p>
            <p className="truncate text-[11px] text-[#71717A]">
              Buyer · Thenjiwe Active
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-medium text-[#A1A1AA] transition-colors hover:bg-[#1F1F22] hover:text-[#F4F4F5] disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0F0F10] text-[#F4F4F5]">
      {/* Desktop Fixed Sidebar (240px) */}
      <aside className="hidden w-[240px] shrink-0 border-r border-[#26262A] lg:sticky lg:top-0 lg:block lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Buyer navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-[260px] flex-col border-r border-[#26262A] bg-[#141416] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2A2A2E] bg-[#1F1F22] text-[#F4F4F5]"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#26262A] bg-[#141416]/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link href="/buyer" className="inline-flex items-center text-[#F4F4F5]">
            <LogoLockup className="h-6 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <div
              id="buyer-mobile-header-actions"
              className="flex items-center gap-1.5"
            />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#2A2A2E] bg-[#1F1F22] text-[#F4F4F5]"
            >
              <Menu className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-[1220px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
