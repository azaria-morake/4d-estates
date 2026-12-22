import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerSession,
  getServerBuyerSettings,
} from "@/lib/buyerServer";
import { BuyerSettingsClient } from "@/components/buyer/BuyerSettingsClient";

export default async function BuyerSettingsPage() {
  const session = await getServerBuyerSession();
  if (!session) redirect("/buyer/login");

  const settings = await getServerBuyerSettings(session.token);
  if (!settings) redirect("/buyer/login");

  return <BuyerSettingsClient initialSettings={settings} />;
}
