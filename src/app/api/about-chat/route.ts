import { NextRequest, NextResponse } from "next/server";

interface IncomingMessage {
  role?: unknown;
  content?: unknown;
}

const FALLBACK_REPLY =
  "I'm getting a lot of questions right now—please try again in a moment, or head straight to the Early Access form on our home page.";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { messages?: unknown };
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Please enter a question for Thenjiwe." },
        { status: 400 }
      );
    }

    const sanitized: Array<{ role: "user" | "assistant"; content: string }> = [];
    for (const item of body.messages as IncomingMessage[]) {
      const role =
        item?.role === "user"
          ? "user"
          : item?.role === "assistant"
            ? "assistant"
            : null;
      const content =
        typeof item?.content === "string" ? item.content.trim() : "";

      if (!role || !content) continue;
      if (role === "user" && content.length > 400) {
        return NextResponse.json(
          { ok: false, error: "Please keep questions under 400 characters." },
          { status: 400 }
        );
      }
      sanitized.push({
        role,
        content: role === "assistant" ? content.slice(0, 2500) : content,
      });
    }

    const trimmed = sanitized.slice(-10);
    if (trimmed.length === 0 || trimmed[trimmed.length - 1].role !== "user") {
      return NextResponse.json(
        { ok: false, error: "Please enter a question for Thenjiwe." },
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

    try {
      const backendResponse = await fetch(
        `${backendBaseUrl}/api/v1/about-chat`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ messages: trimmed }),
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        }
      );

      const data = (await backendResponse.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        fallback?: boolean;
      };

      if (typeof data.reply === "string" && data.reply.trim()) {
        return NextResponse.json({
          ok: true,
          reply: data.reply.trim(),
          fallback: Boolean(data.fallback) || !backendResponse.ok,
        });
      }

      return NextResponse.json({
        ok: true,
        reply: FALLBACK_REPLY,
        fallback: true,
      });
    } catch {
      return NextResponse.json({
        ok: true,
        reply: FALLBACK_REPLY,
        fallback: true,
      });
    }
  } catch {
    return NextResponse.json({
      ok: true,
      reply: FALLBACK_REPLY,
      fallback: true,
    });
  }
}
