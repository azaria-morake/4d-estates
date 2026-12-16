import { NextRequest, NextResponse } from "next/server";

interface CohortRequestBody {
  role?: unknown;
  fullName?: unknown;
  email?: unknown;
  location?: unknown;
  portfolioSize?: unknown;
  utmSource?: unknown;
  website?: unknown;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CohortRequestBody;

    const role =
      body.role === "realtor"
        ? "realtor"
        : body.role === "home_seeker"
          ? "home_seeker"
          : null;
    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const location =
      typeof body.location === "string" ? body.location.trim() : "";
    const portfolioSize =
      typeof body.portfolioSize === "string" ? body.portfolioSize.trim() : "";
    const utmSource =
      typeof body.utmSource === "string" && body.utmSource.trim()
        ? body.utmSource.trim()
        : "direct";
    const website =
      typeof body.website === "string" ? body.website.trim() : "";

    if (!role) {
      return NextResponse.json(
        { ok: false, error: "Please select Home Seeker or Realtor." },
        { status: 400 }
      );
    }

    if (fullName.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please enter your full name." },
        { status: 400 }
      );
    }

    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (role === "home_seeker" && !location) {
      return NextResponse.json(
        { ok: false, error: "Please select your preferred location." },
        { status: 400 }
      );
    }

    if (role === "realtor" && !portfolioSize) {
      return NextResponse.json(
        { ok: false, error: "Please select your active portfolio size." },
        { status: 400 }
      );
    }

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

    let backendResponse: Response;
    try {
      backendResponse = await fetch(`${backendBaseUrl}/api/v1/early-access`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          role,
          fullName,
          email,
          location: role === "home_seeker" ? location : undefined,
          portfolioSize: role === "realtor" ? portfolioSize : undefined,
          utmSource,
          website,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Early access service is temporarily unavailable. Please try again shortly.",
        },
        { status: 503 }
      );
    }

    if (backendResponse.status === 429) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many requests received. Please try again a little later.",
        },
        { status: 429 }
      );
    }

    const data = (await backendResponse.json().catch(() => ({}))) as {
      ok?: boolean;
      id?: number | null;
      firstName?: string;
      role?: "home_seeker" | "realtor";
      emailDispatched?: boolean;
      detail?: string | Array<{ msg?: string }>;
    };

    if (!backendResponse.ok || !data.ok) {
      const detailMsg = Array.isArray(data.detail)
        ? data.detail[0]?.msg
        : typeof data.detail === "string"
          ? data.detail
          : undefined;
      return NextResponse.json(
        {
          ok: false,
          error: detailMsg || "Unable to submit your request. Please try again.",
        },
        { status: backendResponse.status >= 400 ? backendResponse.status : 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: data.id ?? null,
      firstName: data.firstName || fullName.split(/\s+/)[0] || fullName,
      role: data.role || role,
      emailDispatched: Boolean(data.emailDispatched),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to process your request. Please try again." },
      { status: 400 }
    );
  }
}
