import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerSession,
  getServerBuyerViewings,
} from "@/lib/buyerServer";
import { BuyerViewingsClient } from "@/components/buyer/BuyerViewingsClient";

export default async function BuyerViewingsPage() {
  const session = await getServerBuyerSession();
  if (!session) redirect("/buyer/login");

  const viewings = await getServerBuyerViewings(session.token);
  return <BuyerViewingsClient initialViewings={viewings} />;
}
