import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerConversations,
  getServerBuyerMessages,
  getServerBuyerSession,
  getServerBuyerShortlist,
} from "@/lib/buyerServer";
import { BuyerDiscoverClient } from "@/components/buyer/BuyerDiscoverClient";

export default async function BuyerDiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ artifact?: string }>;
}) {
  const session = await getServerBuyerSession();
  if (!session) redirect("/buyer/login");

  const params = await searchParams;
  const pinnedArtifactId =
    typeof params.artifact === "string" && params.artifact.trim()
      ? params.artifact.trim()
      : null;

  const [conversations, shortlist] = await Promise.all([
    getServerBuyerConversations(session.token),
    getServerBuyerShortlist(session.token),
  ]);

  const initialConvId = conversations[0]?.id || null;
  const initialMessages = initialConvId
    ? await getServerBuyerMessages(session.token, initialConvId)
    : [];

  return (
    <BuyerDiscoverClient
      buyer={session.buyer}
      initialConversations={conversations}
      initialConversationId={initialConvId}
      initialMessages={initialMessages}
      initialSavedIds={shortlist.map((s) => s.artifact_id)}
      pinnedArtifactId={pinnedArtifactId}
    />
  );
}
