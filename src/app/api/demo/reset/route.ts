import { NextResponse } from "next/server";
import { resetAndSeedDatabase } from "@/lib/ledgerService";

export async function POST() {
  try {
    await resetAndSeedDatabase();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Demo reset error:", error);
    return NextResponse.json({ error: "Failed to reset demo" }, { status: 500 });
  }
}
