import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl, getBackendHeaders } from "@/lib/realtorServer";
import { getBuyerSessionTokenFromCookies } from "@/lib/buyerServer";

export const dynamic = "force-dynamic";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = await getBuyerSessionTokenFromCookies();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized." }, { status: 401 });
  }

  const { path } = await context.params;
  if (!path || path.length === 0) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }

  const targetPath = path.map((seg) => encodeURIComponent(seg)).join("/");
  const isStream = targetPath.endsWith("/stream") || targetPath.endsWith("/retry");
  const search = request.nextUrl.search || "";
  const targetUrl = `${getBackendBaseUrl()}/api/v1/buyer/${targetPath}${search}`;
  const method = request.method.toUpperCase();

  try {
    let fetchInit: RequestInit;
    if (method === "GET" || method === "HEAD" || method === "DELETE") {
      fetchInit = {
        method,
        headers: getBackendHeaders(token),
        cache: "no-store",
        signal: AbortSignal.timeout(isStream ? 60000 : 30000),
      };
    } else {
      const bodyText = await request.text();
      fetchInit = {
        method,
        headers: getBackendHeaders(token, "application/json"),
        body: bodyText || undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(isStream ? 60000 : 35000),
      };
    }

    const res = await fetch(targetUrl, fetchInit);
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("text/event-stream") && res.body) {
      return new Response(res.body, {
        status: res.status,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { detail: "Backend service unavailable. Please try again." },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
