import React from "react";
import { redirect } from "next/navigation";
import {
  getServerArtifacts,
  getServerRealtorSession,
} from "@/lib/realtorServer";
import { ArtifactStudioClient } from "@/components/realtor/ArtifactStudioClient";

export default async function DashboardStudioIndexPage() {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const artifacts = await getServerArtifacts(session.token);
  const activeCount = artifacts.filter((a) => a.status !== "archived").length;

  return (
    <ArtifactStudioClient
      initialArtifact={null}
      existingArtifacts={artifacts}
      initialStep={1}
      realtorTierLimit={session.realtor.capacity_limit}
      activeArtifactCount={activeCount}
    />
  );
}
