import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const logs = await prisma.voiceLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    const total = logs.length;
    const autoCommitted = logs.filter((l) => l.resolutionStatus === "AUTO_COMMITTED").length;
    const userEdited = logs.filter((l) => l.resolutionStatus === "USER_EDITED").length;
    const userConfirmed = logs.filter((l) => l.resolutionStatus === "USER_CONFIRMED").length;
    const undone = logs.filter((l) => l.resolutionStatus === "UNDONE").length;
    const rejected = logs.filter((l) => l.resolutionStatus === "REJECTED").length;

    const avgLatencyMs =
      total > 0 ? Math.round(logs.reduce((s, l) => s + l.latencyMs, 0) / total) : 450;
    const avgCostInr =
      total > 0
        ? Number((logs.reduce((s, l) => s + l.estimatedCostInr, 0) / total).toFixed(4))
        : 0.012;

    const projectedMonthlyTx = 1800; // 60 tx/day * 30 days
    const projectedMonthlyCostInr = Math.round(avgCostInr * projectedMonthlyTx);
    const saasArpuInr = 199;
    const grossMarginPct = Math.round(
      ((saasArpuInr - projectedMonthlyCostInr) / saasArpuInr) * 100
    );

    return NextResponse.json({
      summary: {
        totalLogs: total,
        autoCommitted,
        userConfirmed,
        userEdited,
        undone,
        rejected,
        avgLatencyMs,
        avgCostInr,
        projectedMonthlyCostInr,
        saasArpuInr,
        grossMarginPct,
      },
      logs,
    });
  } catch (error) {
    console.error("Investor metrics error:", error);
    return NextResponse.json({ error: "Failed to load metrics" }, { status: 500 });
  }
}
