import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/realtorServer";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (!path || path.length !== 3) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const encoded = path.map((seg) => encodeURIComponent(seg)).join("/");
  try {
    const res = await fetch(`${getBackendBaseUrl()}/api/v1/media/${encoded}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Not found" }, { status: res.status });
    }
    const contentType = res.headers.get("content-type") || "application/octet-stream";
    const buffer = await res.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Upstream unavailable" }, { status: 502 });
  }
}
