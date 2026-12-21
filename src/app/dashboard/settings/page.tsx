import React from "react";
import { redirect } from "next/navigation";
import {
  getServerRealtorSession,
  getServerSettings,
} from "@/lib/realtorServer";
import { CalendarSettingsClient } from "@/components/realtor/CalendarSettingsClient";

export default async function DashboardSettingsPage() {
  const session = await getServerRealtorSession();
  if (!session) redirect("/realtor/login");

  const settings = await getServerSettings(session.token);
  if (!settings) redirect("/realtor/login");

  return <CalendarSettingsClient initialSettings={settings} />;
}
