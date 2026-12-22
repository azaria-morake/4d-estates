"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { LogoLockup } from "@/components/BrandMarks";

type AuthMode = "login" | "invite";

export function RealtorLoginClient({
  initialMode = "login",
  initialCode = "",
  initialEmail = "",
}: {
  initialMode?: AuthMode;
  initialCode?: string;
  initialEmail?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Invite activation fields
  const [inviteCode, setInviteCode] = useState(initialCode);
  const [fullName, setFullName] = useState("");
  const [agencyName, setAgencyName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter your work email and password.");
      return;
    }

    if (mode === "invite") {
      if (!inviteCode.trim()) {
        setError("Please enter the invite code issued to you.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (!confirmPassword || password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter to confirm.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint =
        mode === "login"
          ? "/api/realtor/auth/login"
          : "/api/realtor/auth/activate";
      const payload =
        mode === "login"
          ? { email: email.trim(), password }
          : {
              invite_code: inviteCode.trim().toUpperCase(),
              email: email.trim(),
              password,
              full_name: fullName.trim() || undefined,
              agency_name: agencyName.trim() || undefined,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(
          data.error ||
            (mode === "login"
              ? "Invalid work email or password."
              : "Could not activate invite code.")
        );
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-2">
      {/* Left Panel: Architectural Dusk Residence */}
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-end">
        <img
          src="/images/hero-house.jpg"
          alt="Modern South African architectural residence at dusk"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(24,24,27,0.08) 0%, rgba(24,24,27,0.28) 48%, rgba(24,24,27,0.88) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-lg px-12 pb-12 text-white">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80">
            REALTOR PORTAL
          </p>
          <h2 className="mt-3 font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.025em]">
            Receive Introductions,
            <br />
            not Cold Leads.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/85">
            Manage your Property Artifacts and accept briefed viewing
            appointments directly in your calendar.
          </p>
        </div>
      </div>

      {/* Right Panel: Sign-In & Invite Activation Form */}
      <div className="flex flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[400px]">
          <Link
            href="/"
            className="mx-auto mb-8 flex w-fit items-center text-ink transition-opacity hover:opacity-80"
            aria-label="4D Estates home"
          >
            <LogoLockup className="h-9 w-auto" />
          </Link>

          <div className="text-center">
            <h1 className="font-display text-[26px] font-extrabold tracking-[-0.025em] text-ink sm:text-[28px]">
              {mode === "login"
                ? "Sign in to your workspace"
                : "Activate cohort invite"}
            </h1>
            <p className="mt-2 text-[14px] text-secondary">
              {mode === "login"
                ? "Manage your Property Artifacts and viewing briefs."
                : "Enter your one-time invite code to set your password."}
            </p>
          </div>

          <p className="mt-5 text-[11.5px] text-muted">
            <span className="text-terracotta" aria-hidden="true">*</span> Required field
          </p>

          <form onSubmit={handleSubmit} className="mt-2 space-y-4" noValidate>
            {mode === "invite" && (
              <>
                <div>
                  <label
                    htmlFor="realtor-invite-code"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    Invite Code
                    <span className="text-terracotta" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id="realtor-invite-code"
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="4D-XXXX-XXXX"
                    className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 font-mono text-base uppercase tracking-wider text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="realtor-full-name"
                      className="mb-1.5 block text-[13px] font-semibold text-ink"
                    >
                      Full Name{" "}
                      <span className="font-normal text-muted">(optional)</span>
                    </label>
                    <input
                      id="realtor-full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Optional override"
                      className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="realtor-agency-name"
                      className="mb-1.5 block text-[13px] font-semibold text-ink"
                    >
                      Agency{" "}
                      <span className="font-normal text-muted">(optional)</span>
                    </label>
                    <input
                      id="realtor-agency-name"
                      type="text"
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder="Brokerage name"
                      className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="realtor-email"
                className="mb-1.5 block text-[13px] font-semibold text-ink"
              >
                Work Email
                <span className="text-terracotta" aria-hidden="true"> *</span>
              </label>
              <input
                id="realtor-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@agency.com"
                className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="realtor-password"
                  className="text-[13px] font-semibold text-ink"
                >
                  {mode === "login" ? "Password" : "Create Password"}
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(
                        "Password resets during the evaluation cohort are issued manually. Email hello@4destates.co.za from your registered work address."
                      );
                    }}
                    className="text-[12.5px] font-medium text-secondary transition-colors hover:text-ink"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="realtor-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={mode === "invite" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "login" ? "••••••••" : "Minimum 8 characters"
                  }
                  className="h-11 w-full rounded-[10px] border border-subtle bg-surface pl-3.5 pr-11 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none sm:text-[14px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary transition-colors hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {mode === "invite" && (
              <div>
                <label
                  htmlFor="realtor-confirm-password"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  Confirm Password
                  <span className="text-terracotta" aria-hidden="true"> *</span>
                </label>
                <div className="relative">
                  <input
                    id="realtor-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={`h-11 w-full rounded-[10px] border bg-surface pl-3.5 pr-11 text-base text-ink placeholder:text-muted focus:outline-none sm:text-[14px] ${
                      confirmPassword && password !== confirmPassword
                        ? "border-terracotta focus:border-terracotta"
                        : "border-subtle focus:border-terracotta"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirmation password"
                        : "Show confirmation password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary transition-colors hover:text-ink"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <p className="mt-1 text-[12px] font-medium text-terracotta">
                    Passwords do not match.
                  </p>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-terracotta/30 bg-[#FDF8F6] px-3 py-2 text-[13px] font-medium text-terracotta"
              >
                {error}
              </p>
            )}

            {notice && (
              <p className="rounded-lg border border-subtle bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-secondary">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-terracotta px-5 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-terracotta-hover disabled:cursor-not-allowed disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
            >
              <span>
                {isSubmitting
                  ? mode === "login"
                    ? "Signing in..."
                    : "Activating..."
                  : mode === "login"
                    ? "Sign In"
                    : "Activate & Enter Workspace"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {/* Divider + Invite Toggle */}
          <div className="my-6 flex items-center gap-3 text-[12px] text-muted">
            <span className="h-px flex-1 bg-subtle" aria-hidden="true" />
            <span>or</span>
            <span className="h-px flex-1 bg-subtle" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "login" ? "invite" : "login"));
              setConfirmPassword("");
              setError(null);
              setNotice(null);
            }}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-subtle bg-surface px-4 text-[13.5px] font-semibold text-ink transition-colors hover:border-ink/30 hover:bg-surface-muted/60"
          >
            <KeyRound className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <span>
              {mode === "login"
                ? "Have an invite code? Activate account"
                : "Back to standard sign in"}
            </span>
          </button>

          <p className="mt-6 text-center text-[13px] text-secondary">
            Don&apos;t have access yet?{" "}
            <Link
              href="/#evaluation-cohort"
              className="font-semibold text-terracotta hover:underline"
            >
              Request Early Access
            </Link>
          </p>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-muted">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Protected under POPIA</span>
          </p>
        </div>
      </div>
    </div>
  );
}
