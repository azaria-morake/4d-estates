import { NextResponse } from "next/server";
import {
  REALTOR_COOKIE_NAME,
  getBackendBaseUrl,
  getBackendHeaders,
  getSessionTokenFromCookies,
} from "@/lib/realtorServer";

export async function DELETE() {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const res = await fetch(`${getBackendBaseUrl()}/api/v1/realtor/account`, {
      method: "DELETE",
      headers: getBackendHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: data.detail || "Could not delete your account right now.",
        },
        { status: res.status }
      );
    }

    const response = NextResponse.json({ ok: true, ...data });
    response.cookies.set(REALTOR_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach the backend service." },
      { status: 502 }
    );
  }
}
