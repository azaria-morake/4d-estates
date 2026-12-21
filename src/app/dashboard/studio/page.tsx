import React from "react";
import { redirect } from "next/navigation";
import {
  getServerArtifacts,
  getServerRealtorSession,
} from "@/lib/realtorServer";

export default async function DashboardStudioIndexPage() {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const artifacts = await getServerArtifacts(session.token);
  const coTagging = artifacts.find((a) => a.status === "co_tagging");
  const target = coTagging || artifacts[0];
  if (target) {
    redirect(`/dashboard/studio/${target.id}`);
  }
  redirect("/dashboard/artifacts");
}
