import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerSession,
  getServerBuyerShortlist,
} from "@/lib/buyerServer";
import { BuyerShortlistClient } from "@/components/buyer/BuyerShortlistClient";

export default async function BuyerShortlistPage() {
  const session = await getServerBuyerSession();
  if (!session) redirect("/buyer/login");

  const shortlist = await getServerBuyerShortlist(session.token);
  return <BuyerShortlistClient initialSaved={shortlist} />;
}
