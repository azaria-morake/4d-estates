import { NextResponse } from "next/server";
import { getServerBuyerSession } from "@/lib/buyerServer";

export async function GET() {
  const session = await getServerBuyerSession();
  if (!session) {
    return NextResponse.json({ ok: false, buyer: null }, { status: 401 });
  }
  return NextResponse.json({ ok: true, buyer: session.buyer });
}
