import React from "react";
import { redirect } from "next/navigation";
import {
  getServerArtifacts,
  getServerIntroductions,
  getServerRealtorSession,
} from "@/lib/realtorServer";
import { ArtifactsPortfolioClient } from "@/components/realtor/ArtifactsPortfolioClient";

export default async function DashboardArtifactsPage() {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const [artifacts, introductions] = await Promise.all([
    getServerArtifacts(session.token),
    getServerIntroductions(session.token),
  ]);

  return (
    <ArtifactsPortfolioClient
      initialArtifacts={artifacts}
      realtor={session.realtor}
      introductionsCount={introductions.length}
    />
  );
}
