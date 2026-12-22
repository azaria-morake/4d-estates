"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Briefcase, CheckCircle2, ChevronDown, Home, Lock } from "lucide-react";
import { ArchitecturalWireframe } from "./BrandMarks";
import { getUtmSource, trackEvent, type CohortRole } from "@/lib/analytics";

const LOCATION_OPTIONS = [
  "Johannesburg North",
  "Sandton & Surrounds",
  "Pretoria East",
  "Cape Town Atlantic Seaboard",
  "Cape Town Southern Suburbs",
  "Durban / Umhlanga",
  "Other",
];

const PORTFOLIO_OPTIONS = [
  "Solo Agent (1–10 listings)",
  "Boutique Team (11–50 listings)",
  "Brokerage (50+ listings)",
];

interface SubmittedState {
  role: CohortRole;
  firstName: string;
  locationOrCapacity: string;
}

export function EvaluationCohort({
  activeRole,
  onRoleChange,
}: {
  activeRole: CohortRole;
  onRoleChange: (role: CohortRole) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [portfolioSize, setPortfolioSize] = useState("");
  const [website, setWebsite] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedState | null>(null);

  const handleTabClick = (role: CohortRole) => {
    if (role === activeRole) return;
    setErrorMessage(null);
    setSubmitted(null);
    onRoleChange(role);
    trackEvent("cohort_tab_switch", { role, source: "tab" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const locationOrCapacity =
      activeRole === "home_seeker" ? location : portfolioSize;

    if (!fullName.trim() || !email.trim() || !locationOrCapacity) {
      setErrorMessage("Please complete all required fields to request early access.");
      return;
    }

    setIsSubmitting(true);
    const utmSource = getUtmSource();
    try {
      const response = await fetch("/api/cohort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: activeRole,
          fullName: fullName.trim(),
          email: email.trim(),
          location: activeRole === "home_seeker" ? location : undefined,
          portfolioSize: activeRole === "realtor" ? portfolioSize : undefined,
          utmSource,
          website,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        firstName?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.error || "Something went wrong. Please try again.");
        return;
      }

      const firstName =
        data.firstName || fullName.trim().split(/\s+/)[0] || "there";

      setSubmitted({
        role: activeRole,
        firstName,
        locationOrCapacity,
      });

      trackEvent("evaluation_signup_submit", {
        role: activeRole,
        locationOrCapacity,
        utmSource,
      });
    } catch {
      setErrorMessage("Network error while submitting. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="evaluation-cohort" className="bg-canvas pb-12 pt-2 sm:pb-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        <div className="relative overflow-hidden rounded-[24px] border border-subtle bg-gradient-to-br from-[#F3EFEA] via-[#F6F3EE] to-[#FAF9F6] p-5 sm:px-10 sm:py-12 lg:px-12 lg:py-12">
          {/* Architectural wireframe illustration: top-right on mobile, bottom-left on desktop */}
          <ArchitecturalWireframe className="pointer-events-none absolute -top-2 -right-4 w-[145px] opacity-30 lg:top-auto lg:right-auto lg:-bottom-2 lg:-left-4 lg:w-[340px] lg:opacity-35" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-6 sm:gap-10 lg:grid-cols-12 lg:gap-10">
            {/* Left Column Copy */}
            <div className="lg:col-span-5 lg:pl-14 xl:pl-16">
              <div className="flex items-center gap-3">
                <span className="hidden h-px w-8 bg-terracotta sm:block" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-secondary sm:text-ink">
                  JOIN THE EVALUATION COHORT
                </span>
              </div>

              <h2 className="mt-2.5 max-w-[260px] font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:mt-4 sm:max-w-none sm:text-[34px]">
                Help shape the future of real estate.
              </h2>

              <p className="mt-2.5 text-[14px] leading-relaxed text-secondary sm:mt-3.5 sm:text-[15px]">
                Be among the first to experience the full power of 4D Estates and
                Thenjiwe.
              </p>
            </div>

            {/* Right Column Interactive Role Switcher & Form */}
            <div className="lg:col-span-7">
              {/* Segmented Tab Toggle */}
              <div
                role="tablist"
                aria-label="Select your evaluation cohort role"
                className="grid grid-cols-2 rounded-xl border border-subtle bg-[#EAE6DF] p-1 shadow-2xs sm:rounded-full sm:bg-surface"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === "home_seeker"}
                  aria-label="Home Seeker signup tab"
                  onClick={() => handleTabClick("home_seeker")}
                  className={`relative flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:rounded-full sm:text-[14px] ${
                    activeRole === "home_seeker"
                      ? "text-ink sm:text-white"
                      : "text-secondary hover:text-ink sm:text-ink sm:hover:text-terracotta"
                  }`}
                >
                  {activeRole === "home_seeker" && (
                    <motion.span
                      layoutId="cohortRolePill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-surface shadow-xs sm:rounded-full sm:bg-terracotta"
                    />
                  )}
                  <Home className="relative z-10 h-4 w-4" aria-hidden="true" />
                  <span className="relative z-10">Home Seeker</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === "realtor"}
                  aria-label="Realtor signup tab"
                  onClick={() => handleTabClick("realtor")}
                  className={`relative flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:rounded-full sm:text-[14px] ${
                    activeRole === "realtor"
                      ? "text-ink sm:text-white"
                      : "text-secondary hover:text-ink sm:text-ink sm:hover:text-terracotta"
                  }`}
                >
                  {activeRole === "realtor" && (
                    <motion.span
                      layoutId="cohortRolePill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-surface shadow-xs sm:rounded-full sm:bg-terracotta"
                    />
                  )}
                  <Briefcase className="relative z-10 h-4 w-4" aria-hidden="true" />
                  <span className="relative z-10">Realtor</span>
                </button>
              </div>

              {/* Form or Confirmation State */}
              <div className="mt-4 sm:mt-5">
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div
                      key="confirmation"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="rounded-2xl border border-sage/30 bg-surface p-6 shadow-xs"
                    >
                      <div className="flex items-start gap-3.5">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage/12 text-sage">
                          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-[15.5px] font-semibold leading-snug text-ink">
                            You&apos;re on the waiting list, {submitted.firstName}.
                          </p>
                          <p className="mt-1.5 text-[14px] leading-relaxed text-secondary">
                            {submitted.role === "home_seeker"
                              ? `Keep an eye on your inbox for an email from us with your next steps for ${submitted.locationOrCapacity}. Because we review applications carefully in small cohorts, it may take a little longer to receive a response.`
                              : "Keep an eye on your inbox for an email from us with your next steps. Because we review each portfolio carefully in small cohorts, it may take a little longer to receive a response."}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSubmitted(null);
                              setFullName("");
                              setEmail("");
                              setLocation("");
                              setPortfolioSize("");
                            }}
                            className="mt-4 text-[13px] font-semibold text-terracotta hover:underline"
                          >
                            Register another profile →
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.form
                      key={activeRole}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      onSubmit={handleSubmit}
                      className="space-y-3 sm:space-y-4"
                      noValidate
                    >
                      {/* Honeypot field for bot filtering */}
                      <input
                        type="text"
                        name="website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        className="hidden"
                      />
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3.5">
                        {/* Field 1 */}
                        <div>
                          <label
                            htmlFor="cohort-full-name"
                            className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-[12.5px] sm:font-semibold sm:text-ink"
                          >
                            {activeRole === "home_seeker"
                              ? "Full Name"
                              : "Full Name & Agency"}
                            <span className="text-terracotta" aria-hidden="true"> *</span>
                          </label>
                          <input
                            id="cohort-full-name"
                            name="fullName"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder={
                              activeRole === "home_seeker"
                                ? "Full Name (e.g. Azaria Morake) *"
                                : "Full Name & Agency *"
                            }
                            className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none"
                          />
                        </div>

                        {/* Field 2 */}
                        <div>
                          <label
                            htmlFor="cohort-email"
                            className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-[12.5px] sm:font-semibold sm:text-ink"
                          >
                            {activeRole === "home_seeker"
                              ? "Email Address"
                              : "Work Email"}
                            <span className="text-terracotta" aria-hidden="true"> *</span>
                          </label>
                          <input
                            id="cohort-email"
                            name="email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={
                              activeRole === "home_seeker"
                                ? "Email Address *"
                                : "Work Email *"
                            }
                            className="h-11 w-full rounded-[10px] border border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-terracotta focus:outline-none"
                          />
                        </div>

                        {/* Field 3 */}
                        <div>
                          <label
                            htmlFor="cohort-select"
                            className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-[12.5px] sm:font-semibold sm:text-ink"
                          >
                            {activeRole === "home_seeker"
                              ? "Preferred Location"
                              : "Active Portfolio Size"}
                            <span className="text-terracotta" aria-hidden="true"> *</span>
                          </label>
                          <div className="relative">
                            <select
                              id="cohort-select"
                              name={
                                activeRole === "home_seeker"
                                  ? "location"
                                  : "portfolioSize"
                              }
                              required
                              value={
                                activeRole === "home_seeker"
                                  ? location
                                  : portfolioSize
                              }
                              onChange={(e) =>
                                activeRole === "home_seeker"
                                  ? setLocation(e.target.value)
                                  : setPortfolioSize(e.target.value)
                              }
                              className={`h-11 w-full appearance-none rounded-[10px] border border-subtle bg-surface pl-3.5 pr-9 text-base focus:border-terracotta focus:outline-none ${
                                (activeRole === "home_seeker"
                                  ? location
                                  : portfolioSize)
                                  ? "text-ink"
                                  : "text-muted"
                              }`}
                            >
                              <option value="" disabled>
                                {activeRole === "home_seeker"
                                  ? "Preferred Location *"
                                  : "Active Portfolio Size *"}
                              </option>
                              {(activeRole === "home_seeker"
                                ? LOCATION_OPTIONS
                                : PORTFOLIO_OPTIONS
                              ).map((opt) => (
                                <option key={opt} value={opt} className="text-ink">
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      </div>

                      {errorMessage && (
                        <p
                          role="alert"
                          className="text-[13px] font-medium text-terracotta"
                        >
                          {errorMessage}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-ink px-6 py-3.5 text-[14.5px] font-semibold text-white transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
                      >
                        <span>
                          {isSubmitting
                            ? "Submitting Request..."
                            : "Request Early Access"}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted sm:text-[12px]">
                        <Lock className="h-3.5 w-3.5 text-sage sm:text-muted" aria-hidden="true" />
                        <span>
                          Your information is secure and protected under POPIA.
                        </span>
                      </p>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
