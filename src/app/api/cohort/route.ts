import { NextRequest, NextResponse } from "next/server";

interface CohortRequestBody {
  role?: unknown;
  fullName?: unknown;
  email?: unknown;
  location?: unknown;
  portfolioSize?: unknown;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CohortRequestBody;

    const role = body.role === "realtor" ? "realtor" : body.role === "home_seeker" ? "home_seeker" : null;
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const portfolioSize = typeof body.portfolioSize === "string" ? body.portfolioSize.trim() : "";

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

    const firstName = fullName.split(/\s+/)[0] || fullName;

    return NextResponse.json({
      ok: true,
      firstName,
      role,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to process your request. Please try again." },
      { status: 400 }
    );
  }
}
