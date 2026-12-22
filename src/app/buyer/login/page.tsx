import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerBuyerSession } from "@/lib/buyerServer";
import { BuyerLoginClient } from "@/components/buyer/BuyerLoginClient";

export const metadata: Metadata = {
  title: "Buyer Portal Sign In — 4D Estates",
  description:
    "Sign in to your 4D Estates Buyer Workspace to discover homes with Thenjiwe and manage your viewings.",
};

export default async function BuyerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; code?: string; email?: string }>;
}) {
  const session = await getServerBuyerSession();
  if (session) {
    redirect("/buyer");
  }
  const params = await searchParams;
  const initialMode = params.mode === "invite" ? "invite" : "login";
  const initialCode = typeof params.code === "string" ? params.code.trim() : "";
  const initialEmail =
    typeof params.email === "string" ? params.email.trim() : "";

  return (
    <BuyerLoginClient
      initialMode={initialMode}
      initialCode={initialCode}
      initialEmail={initialEmail}
    />
  );
}
