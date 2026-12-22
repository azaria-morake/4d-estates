import React from "react";
import { redirect } from "next/navigation";
import {
  getServerBuyerConversationState,
  getServerBuyerConversations,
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
  const initialState = initialConvId
    ? await getServerBuyerConversationState(session.token, initialConvId)
    : null;

  return (
    <BuyerDiscoverClient
      buyer={session.buyer}
      initialConversations={conversations}
      initialConversationId={initialConvId}
      initialMessages={initialState?.messages || []}
      initialActiveRun={initialState?.active_run || null}
      initialCanSend={initialState?.can_send ?? true}
      initialPendingRetryMessageId={initialState?.pending_retry_message_id || null}
      initialSavedIds={shortlist.map((s) => s.artifact_id)}
      pinnedArtifactId={pinnedArtifactId}
    />
  );
}
