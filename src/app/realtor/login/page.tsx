import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerRealtorSession } from "@/lib/realtorServer";
import { RealtorLoginClient } from "@/components/realtor/RealtorLoginClient";

export const metadata: Metadata = {
  title: "Realtor Portal Sign In — 4D Estates",
  description:
    "Sign in to your 4D Estates Realtor workspace to manage Property Artifacts and briefed buyer Introductions.",
};

export default async function RealtorLoginPage() {
  const session = await getServerRealtorSession();
  if (session) {
    redirect("/dashboard");
  }
  return <RealtorLoginClient />;
}
