import React from "react";
import { notFound, redirect } from "next/navigation";
import {
  getServerArtifactDetail,
  getServerRealtorSession,
} from "@/lib/realtorServer";
import { ArtifactStudioClient } from "@/components/realtor/ArtifactStudioClient";

export default async function DashboardStudioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const { id } = await params;
  const artifact = await getServerArtifactDetail(session.token, id);
  if (!artifact) {
    notFound();
  }

  return (
    <ArtifactStudioClient
      initialArtifact={artifact}
      initialStep={artifact.assets.length > 0 ? 3 : 2}
      realtorTierLimit={session.realtor.capacity_limit}
    />
  );
}
