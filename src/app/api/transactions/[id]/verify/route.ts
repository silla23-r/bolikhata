import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildUpiLink } from "@/lib/ledgerService";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const [tx, merchant] = await Promise.all([
      prisma.transaction.findUnique({
        where: { id },
        include: { customer: true, items: true },
      }),
      prisma.merchant.findFirst(),
    ]);

    if (!tx) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const amountInr = Math.round(tx.amountPaise / 100);
    const upiLink =
      merchant && amountInr > 0
        ? buildUpiLink({
            upiVpa: merchant.upiVpa,
            shopName: merchant.shopName,
            amountInr,
            note: `Receipt ${tx.id.slice(-6)}`,
          })
        : null;

    return NextResponse.json({
      transaction: tx,
      merchant: {
        shopName: merchant?.shopName || "Gupta Kirana Store",
        upiVpa: merchant?.upiVpa || "guptakirana@okaxis",
      },
      upiLink,
    });
  } catch (error) {
    console.error("Verify GET error:", error);
    return NextResponse.json({ error: "Failed to fetch receipt" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { action, disputeNote } = body as {
      action: "CONFIRMED" | "DISPUTED";
      disputeNote?: string;
    };

    if (action !== "CONFIRMED" && action !== "DISPUTED") {
      return NextResponse.json(
        { error: "Invalid verification action" },
        { status: 400 }
      );
    }

    const existing = await prisma.transaction.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: {
        verificationStatus: action,
        verifiedAt: new Date(),
        disputeNote:
          action === "DISPUTED"
            ? disputeNote || "Customer flagged amount/items"
            : null,
      },
      include: { customer: true },
    });

    return NextResponse.json({ ok: true, transaction: updated });
  } catch (error) {
    console.error("Verify POST error:", error);
    return NextResponse.json({ error: "Failed to update verification" }, { status: 500 });
  }
}
