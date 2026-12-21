import { NextResponse } from "next/server";
import { REALTOR_COOKIE_NAME } from "@/lib/realtorServer";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(REALTOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
