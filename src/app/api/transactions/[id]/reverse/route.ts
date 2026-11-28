import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reverseTransaction } from "@/lib/ledgerService";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await reverseTransaction(id);

    await prisma.voiceLog.create({
      data: {
        inputSource: "DEMO_CHIP",
        rawTranscript: `1-Tap Undo: ${result.original.rawTranscript}`,
        aiPredictionJson: JSON.stringify({ intent: "UNDO_LAST" }),
        confidence: 1.0,
        resolutionStatus: "UNDONE",
        finalJson: JSON.stringify({ reversedId: id }),
        latencyMs: 15,
        estimatedCostInr: 0,
      },
    });

    return NextResponse.json({ ok: true, reversal: result.reversal });
  } catch (error) {
    console.error("Reverse tx error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to reverse transaction" },
      { status: 400 }
    );
  }
}
