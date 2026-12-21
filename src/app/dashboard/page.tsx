import React from "react";
import { redirect } from "next/navigation";
import {
  getServerIntroductions,
  getServerRealtorSession,
} from "@/lib/realtorServer";
import { IntroductionsClient } from "@/components/realtor/IntroductionsClient";

export default async function DashboardIntroductionsPage() {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const introductions = await getServerIntroductions(session.token);

  return (
    <IntroductionsClient
      initialIntroductions={introductions}
      availabilityRules={session.realtor.availability_rules}
    />
  );
}
