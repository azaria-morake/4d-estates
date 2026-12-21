import { NextRequest, NextResponse } from "next/server";

const FALLBACK_ERROR_REPLY =
  "I'm getting a lot of requests right now—please try again in a moment, or explore the sample options below.";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      query?: unknown;
      excludeIds?: unknown;
    };

    const query = typeof body.query === "string" ? body.query.trim() : "";
    if (query.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please describe what you are looking for." },
        { status: 400 }
      );
    }
    if (query.length > 300) {
      return NextResponse.json(
        { ok: false, error: "Please keep your search under 300 characters." },
        { status: 400 }
      );
    }

    const excludeIds = Array.isArray(body.excludeIds)
      ? body.excludeIds
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

    const backendBaseUrl = (
      process.env.PYTHON_BACKEND_URL || "http://127.0.0.1:8000"
    ).replace(/\/+$/, "");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const forwardedFor = request.headers.get("x-forwarded-for");
    if (forwardedFor) {
      headers["X-Forwarded-For"] = forwardedFor;
    }

    if (process.env.BACKEND_API_KEY) {
      headers["X-API-Key"] = process.env.BACKEND_API_KEY;
    }

    const backendResponse = await fetch(
      `${backendBaseUrl}/api/v1/property-match`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ query, excludeIds }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    const data = await backendResponse.json().catch(() => null);
    if (!data || typeof data !== "object") {
      return NextResponse.json(
        { ok: false, hasMatch: false, replyText: FALLBACK_ERROR_REPLY, fallback: true },
        { status: 502 }
      );
    }

    return NextResponse.json(data, { status: backendResponse.status });
  } catch {
    return NextResponse.json(
      { ok: false, hasMatch: false, replyText: FALLBACK_ERROR_REPLY, fallback: true },
      { status: 503 }
    );
  }
}
