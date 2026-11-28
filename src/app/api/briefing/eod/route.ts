import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateCustomerRisk } from "@/lib/riskScoring";

export async function GET() {
  try {
    const [merchant, customers, inventory, transactions] = await Promise.all([
      prisma.merchant.findFirst(),
      prisma.customer.findMany(),
      prisma.inventoryItem.findMany(),
      prisma.transaction.findMany({
        where: { isReversed: false },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayCreditPaise = transactions
      .filter((t) => t.type === "ADD_CREDIT" && t.createdAt >= todayStart)
      .reduce((s, t) => s + t.amountPaise, 0);
    const todayCashPaise = transactions
      .filter((t) => t.type === "CASH_SALE" && t.createdAt >= todayStart)
      .reduce((s, t) => s + t.amountPaise, 0);
    const todayRecoveredPaise = transactions
      .filter((t) => t.type === "RECORD_PAYMENT" && t.createdAt >= todayStart)
      .reduce((s, t) => s + t.amountPaise, 0);

    const todaySalesInr = Math.round((todayCreditPaise + todayCashPaise) / 100);
    const todayRecoveredInr = Math.round(todayRecoveredPaise / 100);
    const estProfitInr = Math.round(todaySalesInr * 0.18);
    const totalUdhaarInr = Math.round(
      customers.reduce((s, c) => s + Math.max(0, c.cachedBalancePaise), 0) / 100
    );

    const lowStockItems = inventory.filter((i) => i.stockQty <= i.lowStockThreshold);
    const highRiskCustomers = customers.filter(
      (c) => calculateCustomerRisk(c.cachedBalancePaise, c.lastTxAt).level === "HIGH"
    );

    const lowStockText =
      lowStockItems.length > 0
        ? `Kal subah ke liye ${lowStockItems.map((i) => i.name).join(" aur ")} mangwana zaroori hai.`
        : "Sabhi saaman ka stock poora hai.";

    const riskText =
      highRiskCustomers.length > 0
        ? `${highRiskCustomers.length} grahakon ka purana udhaar overdue hai — unhe WhatsApp reminder bhej dein.`
        : "Sabhi grahakon ka payment samay par chal raha hai.";

    const audioScriptHinglish = `Namaste ${merchant?.ownerName || "Gupta ji"}, aaj ka poora hisaab suniye. Aaj kul ₹${todaySalesInr} ki bikri hui, jisme ₹${todayRecoveredInr} udhaar vasool hua. Aapka anumaanita munafa lagbhag ₹${estProfitInr} raha, aur market mein kul ₹${totalUdhaarInr} udhaar baaki hai. ${lowStockText} ${riskText} Shubh ratri!`;

    return NextResponse.json({
      shopName: merchant?.shopName || "Gupta Kirana Store",
      todaySalesInr,
      todayCashInr: Math.round(todayCashPaise / 100),
      todayCreditInr: Math.round(todayCreditPaise / 100),
      todayRecoveredInr,
      estProfitInr,
      totalUdhaarInr,
      lowStockItems: lowStockItems.map((i) => ({
        name: i.name,
        stockQty: i.stockQty,
        unit: i.unit,
      })),
      highRiskCount: highRiskCustomers.length,
      audioScriptHinglish,
    });
  } catch (error) {
    console.error("EOD briefing error:", error);
    return NextResponse.json({ error: "Failed to build briefing" }, { status: 500 });
  }
}
