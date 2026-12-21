import { cookies } from "next/headers";
import type {
  ArtifactDetail,
  ArtifactSummary,
  Introduction,
  RealtorProfile,
  SettingsPayload,
} from "./realtorTypes";

export const REALTOR_COOKIE_NAME = "fd_realtor_session";

export function getBackendBaseUrl(): string {
  return (process.env.PYTHON_BACKEND_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  );
}

export function getBackendHeaders(
  token?: string,
  contentType?: string
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (contentType) {
    headers["Content-Type"] = contentType;
  }
  if (process.env.BACKEND_API_KEY) {
    headers["X-API-Key"] = process.env.BACKEND_API_KEY;
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export async function getSessionTokenFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(REALTOR_COOKIE_NAME)?.value;
}

async function fetchRealtorBackend<T>(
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

export async function getServerRealtorSession(): Promise<{
  token: string;
  realtor: RealtorProfile;
} | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) return null;
  const realtor = await fetchRealtorBackend<RealtorProfile>(
    "/api/v1/realtor/auth/me",
    token
  );
  if (!realtor) return null;
  return { token, realtor };
}

export async function getServerIntroductions(token: string): Promise<Introduction[]> {
  return (
    (await fetchRealtorBackend<Introduction[]>(
      "/api/v1/realtor/introductions",
      token
    )) || []
  );
}

export async function getServerArtifacts(token: string): Promise<ArtifactSummary[]> {
  return (
    (await fetchRealtorBackend<ArtifactSummary[]>(
      "/api/v1/realtor/artifacts",
      token
    )) || []
  );
}

export async function getServerArtifactDetail(
  token: string,
  artifactId: string
): Promise<ArtifactDetail | null> {
  return fetchRealtorBackend<ArtifactDetail>(
    `/api/v1/realtor/artifacts/${encodeURIComponent(artifactId)}`,
    token
  );
}

export async function getServerSettings(
  token: string
): Promise<SettingsPayload | null> {
  return fetchRealtorBackend<SettingsPayload>("/api/v1/realtor/settings", token);
}
