import { NextRequest, NextResponse } from "next/server";
import {
  getBackendBaseUrl,
  getBackendHeaders,
  getSessionTokenFromCookies,
} from "@/lib/realtorServer";

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = await getSessionTokenFromCookies();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized." }, { status: 401 });
  }

  const { path } = await context.params;
  if (!path || path.length === 0) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }

  const targetPath = path.map((seg) => encodeURIComponent(seg)).join("/");
  const search = request.nextUrl.search || "";
  const targetUrl = `${getBackendBaseUrl()}/api/v1/realtor/${targetPath}${search}`;
  const incomingContentType = request.headers.get("content-type") || "";
  const method = request.method.toUpperCase();

  try {
    let fetchInit: RequestInit;
    if (method === "GET" || method === "HEAD" || method === "DELETE") {
      fetchInit = {
        method,
        headers: getBackendHeaders(token),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      };
    } else if (incomingContentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      fetchInit = {
        method,
        headers: getBackendHeaders(token),
        body: formData,
        cache: "no-store",
        signal: AbortSignal.timeout(60000),
      };
    } else {
      const bodyText = await request.text();
      fetchInit = {
        method,
        headers: getBackendHeaders(token, "application/json"),
        body: bodyText || undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(35000),
      };
    }

    const res = await fetch(targetUrl, fetchInit);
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
