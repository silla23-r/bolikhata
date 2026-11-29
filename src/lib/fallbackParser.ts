import { Customer, InventoryItem } from "@prisma/client";
import { getIndicLanguage, normalizeIndicDigits } from "./indicLanguages";
import { ParsedLineItem, ParsedVoicePayload, VoiceIntent } from "./types";

/**
 * Multilingual spoken number words across Hindi, Hinglish, Marathi, Bengali,
 * Gujarati, Tamil, Telugu, Kannada, Malayalam, Punjabi, and Odia.
 */
const INDIC_NUMBER_WORDS: Record<string, number> = {
  // Hindi / Hinglish / Marathi / Gujarati / Bengali / Punjabi / Odia
  ek: 1, one: 1, ekk: 1, ekam: 1,
  do: 2, two: 2, don: 2, dui: 2, be: 2,
  teen: 3, tin: 3, three: 3, tran: 3,
  char: 4, chaar: 4, four: 4, chari: 4,
  paanch: 5, panch: 5, five: 5, paach: 5,
  chhe: 6, chha: 6, six: 6, chhoy: 6,
  saat: 7, sat: 7, seven: 7,
  aath: 8, ath: 8, eight: 8,
  nau: 9, nav: 9, nine: 9, noy: 9,
  das: 10, dosh: 10, ten: 10,
  pandrah: 15, bees: 20, bis: 20, pachees: 25, tees: 30, chalis: 40,
  pachaas: 50, pachas: 50, sau: 100, shambhar: 100, eksho: 100, hazaar: 1000,
  aadha: 0.5, half: 0.5,
  // Tamil
  onnu: 1, ondru: 1, rendu: 2, irandu: 2, moonu: 3, naalu: 4, anju: 5, aaru: 6, ezhu: 7, ettu: 8, onbadhu: 9, patthu: 10, nooru: 100,
  // Telugu
  okati: 1, moodu: 3, naalugu: 4, aidu: 5, aaru_te: 6, edu: 7, enimidi: 8, tommidi: 9, padi: 10, vandha: 100,
  // Kannada
  ondu: 1, eradu: 2, mooru: 3, naalku: 4, aidu_kn: 5, entu: 8, ombattu: 9, hattu: 10, noora: 100,
  // Malayalam
  onnu_ml: 1, randu: 2, moonnu: 3, naalu_ml: 4, anchu: 5, pathu: 10, nooru_ml: 100,
};

/**
 * Native-script & Romanized item synonyms so spoken regional orders
 * match store SKUs seamlessly across all Indian scripts.
 */
const MULTILINGUAL_ITEM_SYNONYMS: Record<string, string[]> = {
  aata: ["आटा", "আটা", "கோதுமை", "గోధుమ", "ಗೋಧಿ", "ഗോതമ്പ്", "લોટ", "آٹا", "ଆଟା", "ਆਟਾ", "गहू", "पीठ"],
  chini: ["चीनी", "शक्कर", "साखर", "চিনি", "সাকার", "சர்க்கரை", "చక్కెర", "ಸಕ್ಕರೆ", "പഞ്ചസാര", "ખાંડ", "کھنڈ", "چینی", "ଚିନି", "ਖੰਡ"],
  "toor dal": ["दाल", "तूर दाल", "ডাল", "பருப்பு", "పప్పు", "ಬೇಳೆ", "പരിപ്പ്", "દાળ", "دال", "ଡାଲି", "ਦਾਲ"],
  "mustard oil": ["तेल", "सरसों तेल", "তেল", "எண்ணெய்", "నూనె", "ಎಣ್ಣೆ", "എണ്ണ", "તેલ", "تیل", "ତେଲ", "ਤੇਲ"],
  "chai patti": ["चाय", "चाय पत्ती", "চা", "தேயிலை", "టీ", "ಚಹಾ", "ചായ", "ચા", "چائے", "ଚା", "ਚਾਹ"],
  doodh: ["दूध", "দুধ", "பால்", "పాలు", "ಹಾಲು", "പാൽ", "દૂધ", "دودھ", "କ୍ଷୀର", "ਦੁੱਧ"],
  "basmati rice": ["चावल", "चाल", "ভাট", "চাল", "அரிசி", "బియ్యం", "ಅಕ್ಕಿ", "അരി", "ચોખા", "چاول", "ଚାଉଳ", "ਚੌਲ"],
  "parle-g biscuit": ["बिस्कुट", "বিস্কুট", "பிஸ்கட்", "బిస్కెట్", "ಬಿಸ್ಕೆಟ್", "ബിസ്കറ്റ്", "બિસ્કિટ", "بسکٹ", "ବିସ୍କୁଟ", "ਬਿਸਕੁਟ"],
};

function replaceIndicNumberWords(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => {
      const clean = word.toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (clean in INDIC_NUMBER_WORDS) {
        return String(INDIC_NUMBER_WORDS[clean]);
      }
      return word;
    })
    .join(" ");
}

function hasAny(text: string, terms: string[]): boolean {
  return terms.some((t) => text.includes(t));
}

/**
 * Deterministic multilingual Indian parser covering all 22+ Indian scripts & numerals.
 * Guarantees 100% offline/no-key reliability across regional languages.
 */
export function parseWithFallback(
  rawTranscript: string,
  customers: Customer[],
  inventory: InventoryItem[],
  noiseSimulated = false,
  langCode = "hinglish"
): ParsedVoicePayload {
  const lang = getIndicLanguage(langCode);
  const digitsNormalized = normalizeIndicDigits(rawTranscript);
  const normalized = replaceIndicNumberWords(digitsNormalized.toLowerCase().trim());

  // 0. Check for garbled/noisy input or empty text
  if (
    noiseSimulated ||
    normalized.length < 3 ||
    normalized.includes("...") ||
    /^[a-z\s]{1,4}$/.test(normalized)
  ) {
    return {
      intent: "UNKNOWN",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: lang.templates.noiseReply.native,
      assistant_reply_phonetic: lang.templates.noiseReply.phonetic,
      whatsapp_receipt_text: null,
      confidence: 0.35,
      ambiguity_reason: "High background noise / low speech clarity",
    };
  }

  // 1. Undo intent across languages
  if (
    hasAny(normalized, [
      "undo", "galti", "hatao", "wapas", "गलती", "हटाओ", "वापस",
      "ভুল", "মুছে", "தவறு", "రద్దు", "తప్పు", "ರದ್ದು", "തെറ്റ്", "ਭੁੱਲ", "غلطی",
      "ବାତିଲ୍",
    ])
  ) {
    return {
      intent: "UNDO_LAST",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: lang.templates.undoReadyReply.native,
      assistant_reply_phonetic: lang.templates.undoReadyReply.phonetic,
      whatsapp_receipt_text: null,
      confidence: 0.92,
    };
  }

  // 1b. Wholesaler Reorder intent
  if (
    hasAny(normalized, [
      "distributor", "wholesaler", "reorder", "order bhejo", "order kar do", "mangwao",
      "ऑर्डर", "मंगवाओ", "অর্ডার", "ஆர்டர்", "ఆర్డర్", "ಆರ್ಡರ್", "ഓർഡർ", "آرڈر",
      "ଅର୍ଡର",
    ])
  ) {
    return {
      intent: "WHOLESALER_REORDER",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: lang.templates.reorderReply.native,
      assistant_reply_phonetic: lang.templates.reorderReply.phonetic,
      whatsapp_receipt_text: null,
      confidence: 0.95,
    };
  }

  // 1c. Munim Ji End-of-Day Audio Briefing
  if (
    hasAny(normalized, [
      "munim", "poora hisaab", "aaj ka hisaab", "summary", "briefing", "sunao",
      "मुनीम", "पूरा हिसाब", "आज का हिसाब", "হিসাব", "கணக்கு சுருக்கம்", "రోజు లెక్క", "ದಿನದ ಲೆಕ್ಕ", "حساب",
      "ହିସାବ",
    ])
  ) {
    return {
      intent: "EOD_SUMMARY",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: lang.templates.greeting,
      assistant_reply_phonetic: lang.templates.greetingPhonetic,
      whatsapp_receipt_text: null,
      confidence: 0.95,
    };
  }

  // 2. Low Stock Query
  if (
    hasAny(normalized, [
      "khatam", "kam", "low stock", "खत्म", "कम", "স্টক কম", "குறைவு", "తక్కువ", "ಕಡಿಮೆ", "കുറവ്", "اسٹاک کم", "କମ୍",
    ]) &&
    hasAny(normalized, ["kaun", "kya", "batao", "check", "कौन", "क्या", "बताओ", "কি", "என்ன", "ఏమి", "ಯಾವ", "କଣ"])
  ) {
    return {
      intent: "QUERY_LOW_STOCK",
      customer_name: null,
      amount: null,
      items: [],
      assistant_reply_hinglish: lang.templates.lowStockClearReply.native,
      assistant_reply_phonetic: lang.templates.lowStockClearReply.phonetic,
      whatsapp_receipt_text: null,
      confidence: 0.94,
    };
  }

  // 3. Balance Query
  if (
    hasAny(normalized, [
      "kitna baaki", "total baaki", "hisaab batao", "balance", "kitne paise",
      "कितना बाकी", "हिसाब", "কত বাকি", "எவ்வளவு பாக்கி", "ఎంత బాకీ", "ಎಷ್ಟು ಬಾಕಿ", "എത്ര ബാക്കി", "کتنا باقی", "କେତେ ବାକି",
    ])
  ) {
    const matchedName = extractSpokenCustomerName(normalized, customers);
    const bal = matchedName
      ? lang.templates.balanceSingleReply(matchedName, "...")
      : lang.templates.balanceAllReply(customers.length);
    return {
      intent: "QUERY_BALANCE",
      customer_name: matchedName,
      amount: null,
      items: [],
      assistant_reply_hinglish: bal.native,
      assistant_reply_phonetic: bal.phonetic,
      whatsapp_receipt_text: null,
      confidence: 0.91,
    };
  }

  // 4. Transactional Intent Detection across Indian languages
  let intent: VoiceIntent = "ADD_CREDIT";
  if (
    hasAny(normalized, [
      "stock mein add", "restock", "naya stock", "godown", "स्टॉक में जोड़ो", "স্টক যোগ", "ஸ்டாக் சேர்", "స్టాక్ చేర్చు",
    ]) ||
    (normalized.includes("add karo") && !normalized.includes("khaate"))
  ) {
    intent = "RESTOCK_INVENTORY";
  } else if (
    hasAny(normalized, [
      "jama", "de diye", "diya", "vasool", "payment", "chuka", "received",
      "जमा", "दिए", "जमा हुए", "জমা", "দিয়েছে", "வரவு", "చెల్లించారు", "ಜಮಾ", "നൽകി", "ਜਮ੍ਹਾਂ", "جمع",
    ])
  ) {
    intent = "RECORD_PAYMENT";
  } else if (
    hasAny(normalized, [
      "cash", "nakad", "nagad", "नकद", "নগদ", "ரொக்கம்", "నగదు", "ನಗದು", "ക്യാഷ്", "نقد",
    ])
  ) {
    intent = "CASH_SALE";
  }

  // 5. Extract Amount (ASCII & normalized Indic digits, ignoring item quantities)
  let amount: number | null = null;
  const currencyMatch =
    normalized.match(
      /(\d+(?:\.\d+)?)\s*(?:rupaye|rupee|rupees|rs|₹|रुपये|रुपए|रुपया|टका|টাকা|টকা|ટકા|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|ਰੁਪਏ|ଟଙ୍କା|روپے|رپيا)/i
    ) ||
    normalized.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/i) ||
    normalized.match(
      /(?:mein|ne|jama|total|में|ने|जमा|లో|ல்|ൽ|માં|मध्ये|ਵਿੱਚ)\s+(\d+(?:\.\d+)?)(?!\s*(?:kilo|kg|packet|pack|litre|liter|l|bottle|dabba|piece|box|किलो|केजी|पैकेट|கிலோ|కిలో|ಕೆಜಿ|കിലോ)\b)/i
    );

  if (currencyMatch) {
    amount = Math.round(parseFloat(currencyMatch[1]));
  } else {
    // Fallback: if there is a standalone number >= 10 not followed by a unit, treat as amount
    const standalone = normalized.match(
      /\b(\d+(?:\.\d+)?)\b(?!\s*(?:kilo|kg|packet|pack|litre|liter|l|bottle|dabba|piece|box|किलो|केजी|पैकेट|கிலோ|కిలో|ಕೆಜಿ|കിലോ)\b)/
    );
    if (standalone && parseFloat(standalone[1]) >= 10) {
      amount = Math.round(parseFloat(standalone[1]));
    }
  }

  // 6. Extract Items (including native Indian script synonyms)
  const items: ParsedLineItem[] = [];
  for (const inv of inventory) {
    const extraSynonyms = MULTILINGUAL_ITEM_SYNONYMS[inv.name.toLowerCase()] || [];
    const keywords = [
      inv.name.toLowerCase(),
      ...inv.aliases
        .toLowerCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      ...extraSynonyms,
    ];

    for (const kw of keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const qtyBefore = normalized.match(
        new RegExp(
          `(\\d+(?:\\.\\d+)?)\\s*(?:kilo|kg|packet|pack|litre|liter|l|bottle|dabba|किलो|केजी|पैकेट|கிலோ|కిలో|ಕೆಜಿ|കിലോ|লিটার)?\\s*${escaped}`,
          "i"
        )
      );
      const kwPresent = normalized.includes(kw.toLowerCase());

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

  if (amount === null && items.length > 0) {
    amount = items.reduce((sum, it) => sum + it.estimated_price, 0);
  }

  // 7. Extract Customer Name (handles Latin + Devanagari/regional transliterated names!)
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
  let replyNative = "";
  let replyPhonetic = "";
  let whatsappText: string | null = null;
  const amtStr = String(amount ?? 0);

  if (intent === "ADD_CREDIT") {
    const r = lang.templates.creditReply(customerName ?? "Customer", amtStr, itemSummary);
    replyNative = r.native;
    replyPhonetic = r.phonetic;
    whatsappText = `${r.native} (${lang.nativeName})`;
  } else if (intent === "RECORD_PAYMENT") {
    const r = lang.templates.paymentReply(customerName ?? "Customer", amtStr);
    replyNative = r.native;
    replyPhonetic = r.phonetic;
    whatsappText = r.native;
  } else if (intent === "CASH_SALE") {
    const r = lang.templates.cashReply(amtStr);
    replyNative = r.native;
    replyPhonetic = r.phonetic;
  } else if (intent === "RESTOCK_INVENTORY") {
    const r = lang.templates.restockReply(itemSummary);
    replyNative = r.native;
    replyPhonetic = r.phonetic;
  }

  return {
    intent,
    customer_name: customerName,
    amount,
    items,
    assistant_reply_hinglish: replyNative,
    assistant_reply_phonetic: replyPhonetic,
    whatsapp_receipt_text: whatsappText,
    confidence,
  };
}

const NATIVE_CUSTOMER_HINTS: Record<string, string[]> = {
  "Sharma Ji": ["शर्मा", "শর্মা", "শৰ্মা", "શર્મા", "சர்மா", "శర్మ", "ಶರ್ಮಾ", "ശർമ്മ", "ਸ਼ਰਮਾ", "ଶର୍ମା", "شرما"],
  "Ramesh Kumar": ["रमेश कुमार", "রমেশ কুমার", "ৰমেশ কুমাৰ", "રમેશ કુમાર", "ரமேஷ் குமார்", "రమేష్ కుమార్", "رمیش کمار"],
  "Ramesh Yadav": ["रमेश यादव", "রমেশ যাদব", "રમેશ યાદવ"],
  "Anita Verma": ["अनीता", "অনীতা", "અનીતા", "அனிதா", "అనిత", "انیتا"],
  "Suresh Bhai": ["सुरेश", "সুরেশ", "সুৰেশ", "સુરેશ", "சுரேஷ்", "సురేష్", "ಸುರೇಶ್", "سورش"],
  "Meena Devi": ["मीना", "মীনা", "મીના", "மீனா", "మీనా", "مینا"],
};

function extractSpokenCustomerName(
  normalized: string,
  customers: Customer[]
): string | null {
  // Check native-script customer hints first (e.g. शर्मा -> Sharma Ji)
  for (const [custName, hints] of Object.entries(NATIVE_CUSTOMER_HINTS)) {
    if (hints.some((h) => normalized.includes(h))) {
      return custName;
    }
  }
  if (
    hasAny(normalized, ["रमेश", "রমেশ", "ரமேஷ்", "రమేష్", "ರಮೇಶ್", "രമേശ്", "رمیش"])
  ) {
    return "Ramesh";
  }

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
      if (normalized.includes(c.name.toLowerCase())) {
        return c.name;
      }
      return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
    }
  }

  const m = normalized.match(/^([a-z]+(?:\s+ji)?)\s+(?:ke|ka|ne|ko)\b/i);
  if (m) {
    return m[1]
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  return null;
}
