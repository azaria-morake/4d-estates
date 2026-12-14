"use client";

import React, { useState } from "react";
import { Navbar } from "./Navbar";
import { HeroSection } from "./HeroSection";
import { TrustAndDimensions } from "./TrustAndDimensions";
import { DualValueProps } from "./DualValueProps";
import { EvaluationCohort } from "./EvaluationCohort";
import { Footer } from "./Footer";
import { WalkthroughModal } from "./WalkthroughModal";
import { trackEvent, type CohortRole } from "@/lib/analytics";

export function LandingPageClient() {
  const [activeCohortRole, setActiveCohortRole] = useState<CohortRole>("home_seeker");
  const [chatFocusTrigger, setChatFocusTrigger] = useState(0);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);

  const handleStartConversation = () => {
    setChatFocusTrigger((n) => n + 1);
    const card = document.getElementById("takatso-card");
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleSelectCohortRole = (role: CohortRole) => {
    setActiveCohortRole(role);
    trackEvent("cohort_tab_switch", { role, source: "cta" });
    const cohort = document.getElementById("evaluation-cohort");
    if (cohort) {
      cohort.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar
        onSelectCohortRole={handleSelectCohortRole}
        onStartConversation={handleStartConversation}
      />
      <main className="flex-1">
        <HeroSection
          focusTrigger={chatFocusTrigger}
          onStartConversation={handleStartConversation}
          onWatchExperience={() => setIsWalkthroughOpen(true)}
          onOpenCohort={handleSelectCohortRole}
        />
        <TrustAndDimensions />
        <DualValueProps onSelectCohortRole={handleSelectCohortRole} />
        <EvaluationCohort
          activeRole={activeCohortRole}
          onRoleChange={setActiveCohortRole}
        />
      </main>
      <Footer />
      <WalkthroughModal
        isOpen={isWalkthroughOpen}
        onClose={() => setIsWalkthroughOpen(false)}
        onRequestAccess={() => handleSelectCohortRole("home_seeker")}
      />
    </div>
  );
}
