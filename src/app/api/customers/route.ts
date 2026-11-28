import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: [{ cachedBalancePaise: "desc" }, { lastTxAt: "desc" }],
    });
    return NextResponse.json({ customers });
  } catch (error) {
    console.error("Get customers error:", error);
    return NextResponse.json({ error: "Failed to load customers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customer = await prisma.customer.create({
      data: {
        name: String(body.name || "New Customer"),
        phone: String(body.phone || "9876500000"),
        aliases: String(body.name || "").toLowerCase(),
        cachedBalancePaise: 0,
      },
    });
    return NextResponse.json({ customer });
  } catch (error) {
    console.error("Create customer error:", error);
    return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
  }
}
