import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerSession,
  getServerBuyerViewings,
} from "@/lib/buyerServer";
import { BuyerShell } from "@/components/buyer/BuyerShell";

export default async function BuyerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerBuyerSession();
  if (!session) {
    redirect("/buyer/login");
  }

  const viewings = await getServerBuyerViewings(session.token);
  const activeCount = viewings.filter((v) => v.status !== "completed").length;

  return (
    <BuyerShell buyer={session.buyer} activeViewingsCount={activeCount}>
      {children}
    </BuyerShell>
  );
}
