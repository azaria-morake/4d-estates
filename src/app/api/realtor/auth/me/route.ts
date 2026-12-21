import { NextResponse } from "next/server";
import { getServerRealtorSession } from "@/lib/realtorServer";

export async function GET() {
  const session = await getServerRealtorSession();
  if (!session) {
    return NextResponse.json({ ok: false, realtor: null }, { status: 401 });
  }
  return NextResponse.json({ ok: true, realtor: session.realtor });
}
