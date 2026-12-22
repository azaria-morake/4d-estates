"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { LogoLockup } from "@/components/BrandMarks";

type AuthMode = "login" | "invite";

export function BuyerLoginClient({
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

  const [inviteCode, setInviteCode] = useState(initialCode);
  const [fullName, setFullName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter your email address and password.");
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
        mode === "login" ? "/api/buyer/auth/login" : "/api/buyer/auth/activate";
      const payload =
        mode === "login"
          ? { email: email.trim(), password }
          : {
              invite_code: inviteCode.trim().toUpperCase(),
              email: email.trim(),
              password,
              full_name: fullName.trim() || undefined,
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
              ? "Invalid email or password."
              : "Could not activate invite code.")
        );
        return;
      }

      router.push("/buyer");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#0F0F10] text-[#F4F4F5] lg:grid-cols-2">
      {/* Left Panel: Architectural Dusk Residence */}
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-end">
        <img
          src="/images/seekers-interior.jpg"
          alt="Sunlit modern South African living space"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(15,15,16,0.22) 0%, rgba(15,15,16,0.45) 48%, rgba(15,15,16,0.92) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-lg px-12 pb-12 text-[#F4F4F5]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C86D51]">
            BUYER PORTAL
          </p>
          <h2 className="mt-3 font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.025em]">
            Stop Searching.
            <br />
            Start Conversing.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#D4D4D8]">
            Tell Thenjiwe the light, rooms, and neighbourhood feel you want.
            She pulls verified Property Artifacts with priority rooms first and
            books briefed viewings in seconds.
          </p>
        </div>
      </div>

      {/* Right Panel: Dark Obsidian Sign-In / Invite Activation */}
      <div className="flex flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[400px]">
          <Link
            href="/"
            className="mx-auto mb-8 flex w-fit items-center text-[#F4F4F5] transition-opacity hover:opacity-80"
            aria-label="4D Estates home"
          >
            <LogoLockup className="h-9 w-auto" />
          </Link>

          <div className="text-center">
            <h1 className="font-display text-[26px] font-extrabold tracking-[-0.025em] text-[#F4F4F5] sm:text-[28px]">
              {mode === "login"
                ? "Enter your Buyer Workspace"
                : "Activate buyer invite"}
            </h1>
            <p className="mt-2 text-[14px] text-[#A1A1AA]">
              {mode === "login"
                ? "Continue your conversation with Thenjiwe."
                : "Enter your one-time invite code to set your own password."}
            </p>
          </div>

          <p className="mt-5 text-[11.5px] text-[#71717A]">
            <span className="text-[#C86D51]" aria-hidden="true">*</span> Required field
          </p>

          <form onSubmit={handleSubmit} className="mt-2 space-y-4" noValidate>
            {mode === "invite" && (
              <>
                <div>
                  <label
                    htmlFor="buyer-invite-code"
                    className="mb-1.5 block text-[13px] font-semibold text-[#F4F4F5]"
                  >
                    Invite Code
                    <span className="text-[#C86D51]" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id="buyer-invite-code"
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="4D-XXXX-XXXX"
                    className="h-11 w-full rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3.5 font-mono text-base uppercase tracking-wider text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[14px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="buyer-full-name"
                    className="mb-1.5 block text-[13px] font-semibold text-[#F4F4F5]"
                  >
                    Full Name{" "}
                    <span className="font-normal text-[#71717A]">(optional)</span>
                  </label>
                  <input
                    id="buyer-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Optional override"
                    className="h-11 w-full rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3.5 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[14px]"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="buyer-email"
                className="mb-1.5 block text-[13px] font-semibold text-[#F4F4F5]"
              >
                Email Address
                <span className="text-[#C86D51]" aria-hidden="true"> *</span>
              </label>
              <input
                id="buyer-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-3.5 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[14px]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="buyer-password"
                  className="text-[13px] font-semibold text-[#F4F4F5]"
                >
                  {mode === "login" ? "Password" : "Create Password"}
                  <span className="text-[#C86D51]" aria-hidden="true"> *</span>
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(
                        "Password resets during the evaluation cohort are issued manually. Email hello@4destates.co.za from your registered email."
                      );
                    }}
                    className="text-[12.5px] font-medium text-[#A1A1AA] transition-colors hover:text-[#F4F4F5]"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="buyer-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={mode === "invite" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "login" ? "••••••••" : "Minimum 8 characters"
                  }
                  className="h-11 w-full rounded-[10px] border border-[#2A2A2E] bg-[#161618] pl-3.5 pr-11 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#C86D51] focus:outline-none sm:text-[14px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#F4F4F5]"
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
                  htmlFor="buyer-confirm-password"
                  className="mb-1.5 block text-[13px] font-semibold text-[#F4F4F5]"
                >
                  Confirm Password
                  <span className="text-[#C86D51]" aria-hidden="true"> *</span>
                </label>
                <div className="relative">
                  <input
                    id="buyer-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={`h-11 w-full rounded-[10px] border bg-[#161618] pl-3.5 pr-11 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none sm:text-[14px] ${
                      confirmPassword && password !== confirmPassword
                        ? "border-[#C86D51]"
                        : "border-[#2A2A2E] focus:border-[#C86D51]"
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#F4F4F5]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <p className="mt-1 text-[12px] font-medium text-[#C86D51]">
                    Passwords do not match.
                  </p>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-[#C86D51]/40 bg-[#C86D51]/10 px-3 py-2 text-[13px] font-medium text-[#E8A08A]"
              >
                {error}
              </p>
            )}

            {notice && (
              <p className="rounded-lg border border-[#2A2A2E] bg-[#161618] px-3 py-2 text-[12.5px] leading-relaxed text-[#A1A1AA]">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#C86D51] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#B55E44] disabled:cursor-not-allowed disabled:opacity-65"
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

          <div className="my-6 flex items-center gap-3 text-[12px] text-[#71717A]">
            <span className="h-px flex-1 bg-[#26262A]" aria-hidden="true" />
            <span>or</span>
            <span className="h-px flex-1 bg-[#26262A]" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "login" ? "invite" : "login"));
              setConfirmPassword("");
              setError(null);
              setNotice(null);
            }}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-[#2A2A2E] bg-[#161618] px-4 text-[13.5px] font-semibold text-[#F4F4F5] transition-colors hover:border-[#3F3F46] hover:bg-[#1F1F22]"
          >
            <KeyRound className="h-4 w-4 text-[#C86D51]" aria-hidden="true" />
            <span>
              {mode === "login"
                ? "Have an invite code? Activate account"
                : "Back to standard sign in"}
            </span>
          </button>

          <p className="mt-6 text-center text-[13px] text-[#A1A1AA]">
            Don&apos;t have access yet?{" "}
            <Link
              href="/#evaluation-cohort"
              className="font-semibold text-[#C86D51] hover:underline"
            >
              Request Early Access
            </Link>
          </p>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-[#71717A]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Protected under POPIA</span>
          </p>
        </div>
      </div>
    </div>
  );
}
