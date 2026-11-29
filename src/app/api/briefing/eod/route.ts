import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getIndicLanguage } from "@/lib/indicLanguages";
import { calculateCustomerRisk } from "@/lib/riskScoring";

export async function GET(req: NextRequest) {
  try {
    const langCode = req.nextUrl.searchParams.get("lang") || "hinglish";
    const lang = getIndicLanguage(langCode);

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

    let audioScriptHinglish = `Namaste ${merchant?.ownerName || "Gupta ji"}, aaj ka poora hisaab suniye. Aaj kul ₹${todaySalesInr} ki bikri hui, jisme ₹${todayRecoveredInr} udhaar vasool hua. Aapka anumaanita munafa lagbhag ₹${estProfitInr} raha, aur market mein kul ₹${totalUdhaarInr} udhaar baaki hai. ${lowStockText} ${riskText} Shubh ratri!`;

    if (lang.code === "hi" || lang.code === "mr") {
      audioScriptHinglish = `नमस्ते ${merchant?.ownerName || "गुप्ता जी"}, आज का पूरा हिसाब सुनिए। आज कुल ₹${todaySalesInr} की बिक्री हुई, जिसमें ₹${todayRecoveredInr} उधार वसूल हुआ। अनुमानित मुनाफा लगभग ₹${estProfitInr} रहा और बाजार में कुल ₹${totalUdhaarInr} उधार बाकी है।`;
    } else if (lang.code === "bn" || lang.code === "as") {
      audioScriptHinglish = `নমস্কার ${merchant?.ownerName || "গুপ্তা জি"}, আজকের সম্পূর্ণ হিসাব শুনুন। আজ মোট ₹${todaySalesInr} বিক্রি হয়েছে এবং ₹${todayRecoveredInr} বাকি আদায় হয়েছে। আনুমানিক লাভ ₹${estProfitInr} এবং মোট বাকি ₹${totalUdhaarInr}।`;
    } else if (lang.code === "ta") {
      audioScriptHinglish = `வணக்கம் ${merchant?.ownerName || "குப்தா ஜி"}, இன்றைய கணக்கு சுருக்கம்: மொத்த விற்பனை ₹${todaySalesInr}, வசூல் ₹${todayRecoveredInr}, மதிப்பிடப்பட்ட லாபம் ₹${estProfitInr}, மொத்த கடன் பாக்கி ₹${totalUdhaarInr}.`;
    } else if (lang.code === "te") {
      audioScriptHinglish = `నమస్కారం ${merchant?.ownerName || "గుప్తా జీ"}, నేటి పూర్తి లెక్క: మొత్తం అమ్మకం ₹${todaySalesInr}, వసూలు ₹${todayRecoveredInr}, అంచనా లాభం ₹${estProfitInr}, మొత్తం బాకీ ₹${totalUdhaarInr}.`;
    } else if (lang.code === "gu") {
      audioScriptHinglish = `નમસ્તે ${merchant?.ownerName || "ગુપ્તા જી"}, આજનો હિસાબ: કુલ વેચાણ ₹${todaySalesInr}, વસૂલાત ₹${todayRecoveredInr}, અંદાજિત નફો ₹${estProfitInr}, કુલ બાકી ઉધાર ₹${totalUdhaarInr}.`;
    } else if (lang.code === "kn") {
      audioScriptHinglish = `ನಮಸ್ಕಾರ ${merchant?.ownerName || "ಗುಪ್ತಾ ಜೀ"}, ಇಂದಿನ ಲೆಕ್ಕ: ಒಟ್ಟು ಮಾರಾಟ ₹${todaySalesInr}, ವಸೂಲಿ ₹${todayRecoveredInr}, ಅಂದಾಜು ಲಾಭ ₹${estProfitInr}, ಒಟ್ಟು ಬಾಕಿ ₹${totalUdhaarInr}.`;
    } else if (lang.code === "ml") {
      audioScriptHinglish = `നമസ്കാരം ${merchant?.ownerName || "ഗുപ്ത ജി"}, ഇന്നത്തെ കണക്ക്: ആകെ വിൽപ്പന ₹${todaySalesInr}, വരവ് ₹${todayRecoveredInr}, ഏകദേശ ലാഭം ₹${estProfitInr}, ആകെ കിട്ടാനുള്ളത് ₹${totalUdhaarInr}.`;
    } else if (lang.code === "pa") {
      audioScriptHinglish = `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${merchant?.ownerName || "ਗੁਪਤਾ ਜੀ"}, ਅੱਜ ਦਾ ਪੂਰਾ ਹਿਸਾਬ: ਕੁੱਲ ਵਿਕਰੀ ₹${todaySalesInr}, ਵਸੂਲੀ ₹${todayRecoveredInr}, ਅੰਦਾਜ਼ਨ ਮੁਨਾਫ਼ਾ ₹${estProfitInr}, ਕੁੱਲ ਬਕਾਇਆ ₹${totalUdhaarInr}.`;
    } else if (lang.code === "or") {
      audioScriptHinglish = `ନମସ୍କାର ${merchant?.ownerName || "ଗୁପ୍ତା ଜୀ"}, ଆଜିର ହିସାବ: ମୋଟ ବିକ୍ରି ₹${todaySalesInr}, ଆଦାୟ ₹${todayRecoveredInr}, ଅନୁମାନିତ ଲାଭ ₹${estProfitInr}, ମୋଟ ବାକି ₹${totalUdhaarInr}.`;
    } else if (lang.code === "ur") {
      audioScriptHinglish = `آداب ${merchant?.ownerName || "گپتا جی"}، آج کا مکمل حساب: کل فروخت ₹${todaySalesInr}، وصولی ₹${todayRecoveredInr}، متوقع منافع ₹${estProfitInr}، اور کل باقی ادھار ₹${totalUdhaarInr} ہے۔`;
    } else if (lang.code === "en") {
      audioScriptHinglish = `Good evening ${merchant?.ownerName || "Gupta ji"}. Total sales today: ₹${todaySalesInr}, recovered udhaar: ₹${todayRecoveredInr}, estimated margin: ₹${estProfitInr}, and total pending market udhaar: ₹${totalUdhaarInr}.`;
    }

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
