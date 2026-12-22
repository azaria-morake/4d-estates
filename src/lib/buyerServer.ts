import { cookies } from "next/headers";
import { getBackendBaseUrl, getBackendHeaders } from "./realtorServer";
import type {
  BuyerConversation,
  BuyerConversationState,
  BuyerMessage,
  BuyerProfile,
  BuyerSettingsPayload,
  BuyerViewing,
  SavedArtifact,
} from "./buyerTypes";

export const BUYER_COOKIE_NAME = "fd_buyer_session";

export function buyerSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export async function getBuyerSessionTokenFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(BUYER_COOKIE_NAME)?.value;
}

async function fetchBuyerBackend<T>(
  path: string,
  token: string
): Promise<T | null> {
  try {
    const response = await fetch(`${getBackendBaseUrl()}${path}`, {
      headers: getBackendHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function getServerBuyerSession(): Promise<{
  token: string;
  buyer: BuyerProfile;
} | null> {
  const token = await getBuyerSessionTokenFromCookies();
  if (!token) return null;
  const buyer = await fetchBuyerBackend<BuyerProfile>(
    "/api/v1/buyer/auth/me",
    token
  );
  if (!buyer) return null;
  return { token, buyer };
}

export async function getServerBuyerConversations(
  token: string
): Promise<BuyerConversation[]> {
  return (
    (await fetchBuyerBackend<BuyerConversation[]>(
      "/api/v1/buyer/conversations",
      token
    )) || []
  );
}

export async function getServerBuyerMessages(
  token: string,
  conversationId: string
): Promise<BuyerMessage[]> {
  return (
    (await fetchBuyerBackend<BuyerMessage[]>(
      `/api/v1/buyer/conversations/${encodeURIComponent(conversationId)}/messages`,
      token
    )) || []
  );
}

export async function getServerBuyerConversationState(
  token: string,
  conversationId: string
): Promise<BuyerConversationState | null> {
  return fetchBuyerBackend<BuyerConversationState>(
    `/api/v1/buyer/conversations/${encodeURIComponent(conversationId)}/state`,
    token
  );
}

export async function getServerBuyerShortlist(
  token: string
): Promise<SavedArtifact[]> {
  return (
    (await fetchBuyerBackend<SavedArtifact[]>(
      "/api/v1/buyer/shortlist",
      token
    )) || []
  );
}

export async function getServerBuyerViewings(
  token: string
): Promise<BuyerViewing[]> {
  return (
    (await fetchBuyerBackend<BuyerViewing[]>(
      "/api/v1/buyer/viewings",
      token
    )) || []
  );
}

export async function getServerBuyerSettings(
  token: string
): Promise<BuyerSettingsPayload | null> {
  return fetchBuyerBackend<BuyerSettingsPayload>(
    "/api/v1/buyer/settings",
    token
  );
}
