import { Customer, InventoryItem } from "@prisma/client";
import { ParsedLineItem, ParsedVoicePayload, VoiceIntent } from "./types";

const HINDI_NUMBERS: Record<string, number> = {
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  chaar: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  pandrah: 15,
  bees: 20,
  pachees: 25,
  tees: 30,
  chalis: 40,
  pachaas: 50,
  sau: 100,
  aadha: 0.5,
  half: 0.5,
};

function replaceHindiNumbers(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => {
      const clean = word.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (clean in HINDI_NUMBERS) {
        return String(HINDI_NUMBERS[clean]);
      }
      return word;
    })
    .join(" ");
}

/**
 * Deterministic Hinglish/Hindi/English fallback parser.
 * Guarantees 100% live demo reliability even without an LLM API key or internet.
 */
export function parseWithFallback(
  rawTranscript: string,
  customers: Customer[],
  inventory: InventoryItem[],
  noiseSimulated = false
): ParsedVoicePayload {
  const normalized = replaceHindiNumbers(rawTranscript.toLowerCase().trim());

  // 0. Check for garbled/noisy input or empty text
  if (
    noiseSimulated ||
    normalized.length < 4 ||
    normalized.includes("...") ||
    /^[a-z\s]{1,5}$/.test(normalized)
  ) {
    return {
      intent: "UNKNOWN",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish:
        "Shayad dukaan mein shor zyada tha. Kripya ek baar phir saaf bolein.",
      whatsapp_receipt_text: null,
      confidence: 0.35,
      ambiguity_reason: "High background noise / low speech clarity",
    };
  }

  // 1. Detect Undo intent
  if (
    normalized.includes("undo") ||
    normalized.includes("galti") ||
    normalized.includes("hatao") ||
    normalized.includes("wapas")
  ) {
    return {
      intent: "UNDO_LAST",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: "Pichli entry undo karne ke liye taiyaar.",
      whatsapp_receipt_text: null,
      confidence: 0.92,
    };
  }

  // 1b. Detect Wholesaler Reorder intent
  if (
    normalized.includes("distributor") ||
    normalized.includes("wholesaler") ||
    normalized.includes("reorder") ||
    normalized.includes("order bhejo") ||
    normalized.includes("order kar do") ||
    normalized.includes("mangwao")
  ) {
    return {
      intent: "WHOLESALER_REORDER",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish:
        "Kam stock wale saaman ka wholesaler WhatsApp order taiyaar kar raha hoon.",
      whatsapp_receipt_text: null,
      confidence: 0.95,
    };
  }

  // 1c. Detect Munim Ji End-of-Day Audio Briefing
  if (
    normalized.includes("munim") ||
    normalized.includes("poora hisaab") ||
    normalized.includes("aaj ka hisaab") ||
    normalized.includes("summary") ||
    normalized.includes("briefing") ||
    normalized.includes("sunao")
  ) {
    return {
      intent: "EOD_SUMMARY",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish:
        "Munim Ji aaj ka poora hisaab-kitab suna rahe hain.",
      whatsapp_receipt_text: null,
      confidence: 0.95,
    };
  }

  // 2. Detect Low Stock query
  if (
    (normalized.includes("khatam") ||
      normalized.includes("kam") ||
      normalized.includes("low stock") ||
      normalized.includes("stock")) &&
    (normalized.includes("kaun") ||
      normalized.includes("kya") ||
      normalized.includes("batao") ||
      normalized.includes("check"))
  ) {
    return {
      intent: "QUERY_LOW_STOCK",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: "Abhi low stock saaman check kar raha hoon.",
      whatsapp_receipt_text: null,
      confidence: 0.94,
    };
  }

  // 3. Detect Balance Query
  if (
    normalized.includes("kitna baaki") ||
    normalized.includes("total baaki") ||
    normalized.includes("hisaab batao") ||
    normalized.includes("balance") ||
    normalized.includes("kitne paise")
  ) {
    const matchedName = extractSpokenCustomerName(normalized, customers);
    return {
      intent: "QUERY_BALANCE",
      customer_name: matchedName,
      amount: null,
      items: [],
      assistant_reply_hinglish: matchedName
        ? `${matchedName} ka baaki hisaab dikha raha hoon.`
        : "Sabhi grahakon ka kul udhaar hisaab dikha raha hoon.",
      whatsapp_receipt_text: null,
      confidence: 0.91,
    };
  }

  // 4. Detect Intent among transactional types
  let intent: VoiceIntent = "ADD_CREDIT";
  if (
    normalized.includes("stock mein add") ||
    normalized.includes("restock") ||
    normalized.includes("naya stock") ||
    normalized.includes("godown") ||
    (normalized.includes("add karo") && !normalized.includes("khaate"))
  ) {
    intent = "RESTOCK_INVENTORY";
  } else if (
    normalized.includes("jama") ||
    normalized.includes("de diye") ||
    normalized.includes("diya") ||
    normalized.includes("vasool") ||
    normalized.includes("payment") ||
    normalized.includes("chuka")
  ) {
    intent = "RECORD_PAYMENT";
  } else if (
    normalized.includes("cash") ||
    normalized.includes("nakad") ||
    normalized.includes("nagad")
  ) {
    intent = "CASH_SALE";
  }

  // 5. Extract Amount (look for numbers near rupaye/rs/rupees, ignoring item quantities like "2 kilo")
  let amount: number | null = null;
  const currencyMatch =
    normalized.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rupee|rupees|rs|₹)/i) ||
    normalized.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/i) ||
    normalized.match(
      /(?:mein|ne|jama|total)\s+(\d+(?:\.\d+)?)(?!\s*(?:kilo|kg|packet|pack|litre|liter|l|bottle|dabba|piece|box)\b)/i
    );
  if (currencyMatch) {
    amount = Math.round(parseFloat(currencyMatch[1]));
  }

  // 6. Extract Items from Inventory Catalog
  const items: ParsedLineItem[] = [];
  for (const inv of inventory) {
    const keywords = [
      inv.name.toLowerCase(),
      ...inv.aliases
        .toLowerCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ];

    for (const kw of keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // Match "<qty> <optional unit> <keyword>" or "<keyword> <qty>"
      const qtyBefore = normalized.match(
        new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:kilo|kg|packet|pack|litre|liter|l|bottle|dabba)?\\s*${escaped}\\b`, "i")
      );
      const kwPresent = new RegExp(`\\b${escaped}\\b`, "i").test(normalized);

      if (qtyBefore || kwPresent) {
        const qty = qtyBefore ? parseFloat(qtyBefore[1]) : 1;
        const estPrice = Math.round((inv.pricePerUnitPaise / 100) * qty);
        items.push({
          name: inv.name,
          inventoryItemId: inv.id,
          quantity: qty,
          unit: inv.unit,
          estimated_price: estPrice,
        });
        break;
      }
    }
  }

  // If no explicit amount spoken, auto-sum from matched catalog items
  if (amount === null && items.length > 0) {
    amount = items.reduce((sum, it) => sum + it.estimated_price, 0);
  }

  // 7. Extract Customer Name
  const customerName =
    intent === "RESTOCK_INVENTORY" || intent === "CASH_SALE"
      ? null
      : extractSpokenCustomerName(normalized, customers);

  // 8. Confidence heuristic
  let confidence = 0.9;
  if ((intent === "ADD_CREDIT" || intent === "RECORD_PAYMENT") && !customerName) {
    confidence = 0.62;
  }
  if (amount === null || amount <= 0) {
    confidence = Math.min(confidence, 0.58);
  }

  const itemSummary = items.map((i) => `${i.quantity} ${i.unit} ${i.name}`).join(", ");
  let reply = "";
  let whatsappText: string | null = null;

  if (intent === "ADD_CREDIT") {
    reply = `${customerName ?? "Grahak"} ke khaate mein ₹${amount ?? 0} likh diye${itemSummary ? ` (${itemSummary})` : ""}.`;
    whatsappText = `Namaste ${customerName ?? "ji"}, Gupta Kirana Store mein aapke khaate mein ₹${amount ?? 0} ka udhaar darj hua hai${itemSummary ? ` (${itemSummary})` : ""}. Dhanyavaad!`;
  } else if (intent === "RECORD_PAYMENT") {
    reply = `${customerName ?? "Grahak"} ke ₹${amount ?? 0} jama ho gaye.`;
    whatsappText = `Namaste ${customerName ?? "ji"}, Gupta Kirana Store ko ₹${amount ?? 0} ka payment prapt hua. Dhanyavaad!`;
  } else if (intent === "CASH_SALE") {
    reply = `₹${amount ?? 0} ki cash sale darj ho gayi${itemSummary ? ` (${itemSummary})` : ""}.`;
  } else if (intent === "RESTOCK_INVENTORY") {
    reply = `Stock update ho gaya: ${itemSummary || "Naya stock add hua"}.`;
  }

  return {
    intent,
    customer_name: customerName,
    amount,
    items,
    assistant_reply_hinglish: reply,
    whatsapp_receipt_text: whatsappText,
    confidence,
  };
}

function extractSpokenCustomerName(
  normalized: string,
  customers: Customer[]
): string | null {
  // First check known customer names / first names / aliases
  for (const c of customers) {
    const firstWord = c.name.toLowerCase().split(" ")[0];
    const aliases = c.aliases
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (
      normalized.includes(c.name.toLowerCase()) ||
      (firstWord.length >= 3 && normalized.includes(firstWord)) ||
      aliases.some((a) => normalized.includes(a))
    ) {
      // Return raw spoken token if only first name was spoken so disambiguation triggers!
      if (normalized.includes(c.name.toLowerCase())) {
        return c.name;
      }
      return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
    }
  }

  // Otherwise try regex pattern "<Name> ke khaate" or "<Name> ne"
  const m = normalized.match(/^([a-z]+(?:\s+ji)?)\s+(?:ke|ka|ne|ko)\b/i);
  if (m) {
    return m[1]
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  return null;
}
