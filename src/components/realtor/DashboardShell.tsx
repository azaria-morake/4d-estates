"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Calendar,
  FileText,
  LogOut,
  Menu,
  PenTool,
  Users,
  X,
} from "lucide-react";
import { LogoLockup } from "@/components/BrandMarks";
import type { RealtorProfile } from "@/lib/realtorTypes";

export function DashboardShell({
  realtor,
  pendingCount,
  children,
}: {
  realtor: RealtorProfile;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    {
      href: "/dashboard",
      label: "Introductions",
      icon: Users,
      badge: pendingCount > 0 ? pendingCount : null,
      active: pathname === "/dashboard",
    },
    {
      href: "/dashboard/artifacts",
      label: "Property Artifacts",
      icon: FileText,
      badge: null,
      active: pathname.startsWith("/dashboard/artifacts"),
    },
    {
      href: "/dashboard/studio",
      label: "Artifact Studio",
      icon: PenTool,
      badge: null,
      active: pathname.startsWith("/dashboard/studio"),
    },
    {
      href: "/dashboard/settings",
      label: "Calendar & Settings",
      icon: Calendar,
      badge: null,
      active: pathname.startsWith("/dashboard/settings"),
    },
  ];

  const initials = realtor.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/realtor/auth/logout", { method: "POST" });
      router.push("/realtor/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div>
        {/* Brand Lockup */}
        <div className="px-5 pb-5 pt-6">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center text-ink"
            aria-label="4D Estates Realtor Dashboard"
          >
            <LogoLockup className="h-7 w-auto" />
          </Link>
        </div>

        {/* Realtor Profile Block */}
        <div className="border-y border-subtle px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-subtle bg-surface-muted font-display text-[12px] font-bold text-ink">
              {initials || "4D"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">
                {realtor.full_name}
              </p>
              <p className="truncate text-[11.5px] text-secondary">
                {realtor.agency_name || realtor.email}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 px-3 py-4" aria-label="Realtor dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-[13.5px] transition-colors ${
                  item.active
                    ? "bg-surface-muted font-semibold text-ink"
                    : "font-medium text-secondary hover:bg-surface-muted/60 hover:text-ink"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      item.active ? "text-terracotta" : "text-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.badge !== null && (
                  <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status & Sign Out */}
      <div className="border-t border-subtle px-4 py-4 space-y-2.5">
        <div className="flex items-center justify-between rounded-[10px] border border-subtle/80 bg-canvas px-3 py-2">
          <span className="flex items-center gap-2 text-[12px] font-medium text-ink">
            <Activity className="h-3.5 w-3.5 text-sage" aria-hidden="true" />
            <span>Thenjiwe Agent</span>
          </span>
          <span className="text-[11px] font-semibold text-sage">Active</span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] font-medium text-secondary transition-colors hover:bg-surface-muted/70 hover:text-ink disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Fixed Sidebar (240px) */}
      <aside className="hidden w-[240px] shrink-0 border-r border-subtle lg:block lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
        >
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-[260px] flex-col border-r border-subtle bg-surface shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-subtle bg-canvas text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-subtle bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link href="/dashboard" className="inline-flex items-center text-ink">
            <LogoLockup className="h-6 w-auto" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-subtle bg-canvas text-ink"
          >
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-[1220px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
