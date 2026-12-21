import { NextRequest, NextResponse } from "next/server";
import {
  REALTOR_COOKIE_NAME,
  getBackendBaseUrl,
  getBackendHeaders,
  sessionCookieOptions,
} from "@/lib/realtorServer";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const res = await fetch(
      `${getBackendBaseUrl()}/api/v1/realtor/auth/activate`,
      {
        method: "POST",
        headers: getBackendHeaders(undefined, "application/json"),
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token) {
      return NextResponse.json(
        { ok: false, error: data.detail || "Could not activate invite code." },
        { status: res.status || 400 }
      );
    }

    const response = NextResponse.json({ ok: true, realtor: data.realtor });
    response.cookies.set(REALTOR_COOKIE_NAME, data.token, sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach the authentication server." },
      { status: 502 }
    );
  }
}
