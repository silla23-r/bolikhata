import { CustomerRiskProfile, RiskLevel } from "./types";

/**
 * Computes Smart Udhaar Risk Score & Polite Nudge copy for a customer
 * based on pending balance and days since last transaction/repayment.
 */
export function calculateCustomerRisk(
  cachedBalancePaise: number,
  lastTxAt: Date | string
): CustomerRiskProfile {
  const balanceInr = Math.round(cachedBalancePaise / 100);
  const lastDate = typeof lastTxAt === "string" ? new Date(lastTxAt) : lastTxAt;
  const daysSince = Math.max(
    0,
    Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24))
  );

  if (balanceInr <= 0) {
    return {
      level: "LOW",
      daysSinceLastTx: daysSince,
      score: 96,
      badgeText: "Settled • Top Payer",
      warningText: null,
    };
  }

  let level: RiskLevel = "LOW";
  let score = 88;
  let badgeText = "Good • On Track";
  let warningText: string | null = null;

  if (daysSince >= 15 || balanceInr >= 700) {
    level = "HIGH";
    score = Math.max(32, 72 - daysSince);
    badgeText =
      daysSince >= 15
        ? `Overdue ${daysSince}d • High Risk`
        : `High Due ₹${balanceInr}`;
    warningText = `Alert: ₹${balanceInr} pehle se ${daysSince > 0 ? `${daysSince} din se ` : ""}baaki hai. Naya udhaar dene se pehle confirm karein.`;
  } else if (daysSince >= 7 || balanceInr >= 400) {
    level = "WATCH";
    score = 71;
    badgeText = `Due ${daysSince}d • Nudge Ready`;
    warningText = null;
  }

  return {
    level,
    daysSinceLastTx: daysSince,
    score,
    badgeText,
    warningText,
  };
}

export type NudgeTone = "polite" | "salary" | "firm";

export function buildPoliteNudgeMessage(params: {
  customerName: string;
  shopName: string;
  balanceInr: number;
  tone: NudgeTone;
  upiLink: string;
}): string {
  const { customerName, shopName, balanceInr, tone, upiLink } = params;
  if (tone === "salary") {
    return `Namaste ${customerName} ji 🙏\nMahine ki shuruat ho gayi hai — ${shopName} mein aapka ₹${balanceInr} ka udhaar hisaab baaki hai. Kripya suvidha anusar niche diye UPI link se jama kar dein.\n\nPay via UPI: ${upiLink}`;
  }
  if (tone === "firm") {
    return `Namaste ${customerName},\n${shopName} mein aapka ₹${balanceInr} ka purana udhaar kaafi din se baaki hai. Aaj payment clear karne ki kripa karein taaki aage ka saaman suvidha se mil sake.\n\nPay via UPI: ${upiLink}`;
  }
  return `Namaste ${customerName} ji 😊\n${shopName} se yaad dilana tha ki aapka ₹${balanceInr} ka hisaab baaki hai. Jab samay mile niche UPI se pay kar dein. Dhanyavaad!\n\nPay via UPI: ${upiLink}`;
}
