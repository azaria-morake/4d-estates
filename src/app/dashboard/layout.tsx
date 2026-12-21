import React from "react";
import { redirect } from "next/navigation";
import {
  getServerIntroductions,
  getServerRealtorSession,
} from "@/lib/realtorServer";
import { DashboardShell } from "@/components/realtor/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerRealtorSession();
  if (!session) {
    redirect("/realtor/login");
  }

  const introductions = await getServerIntroductions(session.token);
  const pendingCount = introductions.filter((i) => i.status === "pending").length;

  return (
    <DashboardShell realtor={session.realtor} pendingCount={pendingCount}>
      {children}
    </DashboardShell>
  );
}
