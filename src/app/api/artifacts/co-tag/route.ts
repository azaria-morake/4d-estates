import { NextRequest, NextResponse } from "next/server";
import {
  getBackendBaseUrl,
  getBackendHeaders,
  getSessionTokenFromCookies,
} from "@/lib/realtorServer";

export async function POST(request: NextRequest) {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      artifactId?: string;
      assetId?: string;
    };
    if (!body.artifactId || !body.assetId) {
      return NextResponse.json(
        { ok: false, error: "artifactId and assetId are required." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${getBackendBaseUrl()}/api/v1/realtor/artifacts/${encodeURIComponent(body.artifactId)}/assets/${encodeURIComponent(body.assetId)}/co-tag`,
      {
        method: "POST",
        headers: getBackendHeaders(token, "application/json"),
        cache: "no-store",
        signal: AbortSignal.timeout(35000),
      }
    );

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Co-tagging service unavailable." },
      { status: 502 }
    );
  }
}
