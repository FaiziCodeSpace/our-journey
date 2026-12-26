import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { announceDueLetters, announceOnThisDay } from "@/lib/due";

export const dynamic = "force-dynamic";

// Called once a day by Vercel (see vercel.json). Every notification it
// sends is once-only and it returns no private data, so an extra call is
// harmless. Set CRON_SECRET on Vercel to lock it down completely.
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await connectDB();
    await announceDueLetters();
    await announceOnThisDay();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[cron/daily] failed:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
