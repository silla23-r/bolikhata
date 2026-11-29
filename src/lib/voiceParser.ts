import { Customer, InventoryItem } from "@prisma/client";
import { parseWithFallback } from "./fallbackParser";
import { getIndicLanguage, normalizeIndicDigits } from "./indicLanguages";
import { ParsedVoicePayload } from "./types";

interface ParseResult {
  payload: ParsedVoicePayload;
  provider: string;
  latencyMs: number;
  estimatedCostInr: number;
  rawTranscript: string;
}

function safeParseJson(text: string) {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

function buildSystemPrompt(
  customers: Customer[],
  inventory: InventoryItem[],
  langCode = "hinglish"
): string {
  const lang = getIndicLanguage(langCode);
  const customerList = customers.map((c) => c.name).join(", ");
  const catalogList = inventory
    .map((i) => `${i.name} (${i.unit}, ₹${Math.round(i.pricePerUnitPaise / 100)}/${i.unit})`)
    .join("; ");

  return `You are BoliKhata AI, an expert pan-India kirana store voice-to-ledger parser supporting ALL 22+ Indian languages (Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Nepali, Konkani, Maithili, Sanskrit, Dogri, Bodo, Santali, Manipuri, Kashmiri, Sindhi, Hinglish, English) and all Indian script numerals.

Store Customers: ${customerList}
Store Inventory Catalog: ${catalogList}
Merchant Preferred Reply Language: ${lang.name} (${lang.nativeName}, Script: ${lang.script})

Rules:
1. Classify intent as one of: ADD_CREDIT, RECORD_PAYMENT, CASH_SALE, RESTOCK_INVENTORY, QUERY_BALANCE, QUERY_LOW_STOCK, WHOLESALER_REORDER, EOD_SUMMARY, UNDO_LAST, UNKNOWN.
2. Convert any native Indian numerals (e.g. २५०, ২৫০, ௨௫௦, ౨౫౦, ૨૫૦, ೨೫೦, ൨൫൦, ੨੫੦, ୨୫୦, ۲۵۰) into standard JSON numbers.
3. Map spoken/transliterated customer and item names to the exact Store Customers and Store Inventory Catalog names above.
4. If the user does NOT state a total amount for items, calculate it using the Store Inventory Catalog unit prices.
5. If the user says only a first name like "Ramesh", output "Ramesh" as customer_name (do NOT guess full surname).
6. Write "assistant_reply_hinglish" and "whatsapp_receipt_text" naturally in ${lang.name} (${lang.nativeName}).
7. Also include "assistant_reply_phonetic" with simple Latin-script pronunciation of that reply in ${lang.name} (so any voice engine can speak ${lang.name} aloud).
8. Set confidence between 0.0 and 1.0 (use < 0.55 if speech is garbled/nonsensical noise).
9. Output STRICT JSON only (no markdown fences):
{
  "intent": "...",
  "customer_name": string | null,
  "amount": number | null,
  "items": [{ "name": string, "quantity": number, "unit": string, "estimated_price": number }],
  "assistant_reply_hinglish": string,
  "assistant_reply_phonetic": string,
  "whatsapp_receipt_text": string | null,
  "confidence": number
}`;
}

export async function parseVoiceInput(params: {
  transcript?: string;
  audioBase64?: string;
  audioMimeType?: string;
  customers: Customer[];
  inventory: InventoryItem[];
  noiseSimulated?: boolean;
  langCode?: string;
}): Promise<ParseResult> {
  const start = Date.now();
  const {
    transcript,
    audioBase64,
    audioMimeType,
    customers,
    inventory,
    noiseSimulated,
    langCode = "hinglish",
  } = params;
  const normalizedInput = transcript ? normalizeIndicDigits(transcript) : "";

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  // Try Gemini 2.5 Flash first (supports both native audio & text JSON across all Indian languages!)
  if (geminiKey && !noiseSimulated) {
    try {
      const parts: Array<Record<string, unknown>> = [
        { text: buildSystemPrompt(customers, inventory, langCode) },
      ];

      if (audioBase64 && audioMimeType) {
        parts.push({
          inline_data: {
            mime_type: audioMimeType,
            data: audioBase64,
          },
        });
        parts.push({
          text: "Transcribe the Indian-language audio internally and output the strict JSON object. Also include a field \"transcript\" with what you heard.",
        });
      } else if (normalizedInput) {
        parts.push({ text: `Transcript: "${transcript}"` });
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.1,
            },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = safeParseJson(text);
          const resolvedTranscript = parsed.transcript || transcript || "[Audio Command]";
          return {
            payload: {
              intent: parsed.intent || "UNKNOWN",
              customer_name: parsed.customer_name ?? null,
              amount: parsed.amount ?? null,
              items: Array.isArray(parsed.items) ? parsed.items : [],
              assistant_reply_hinglish:
                parsed.assistant_reply_hinglish || "Entry process ho gayi.",
              assistant_reply_phonetic: parsed.assistant_reply_phonetic ?? null,
              whatsapp_receipt_text: parsed.whatsapp_receipt_text ?? null,
              confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.9,
            },
            provider: "gemini-2.5-flash",
            latencyMs: Date.now() - start,
            estimatedCostInr: 0.012,
            rawTranscript: resolvedTranscript,
          };
        }
      }
    } catch {
      // Fall through cleanly to OpenAI / deterministic fallback
    }
  }

  // Try OpenAI if configured and we have a text transcript
  if (openaiKey && transcript && !noiseSimulated) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.1,
          messages: [
            { role: "system", content: buildSystemPrompt(customers, inventory, langCode) },
            { role: "user", content: `Transcript: "${transcript}"` },
          ],
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) {
          const parsed = safeParseJson(text);
          return {
            payload: {
              intent: parsed.intent || "UNKNOWN",
              customer_name: parsed.customer_name ?? null,
              amount: parsed.amount ?? null,
              items: Array.isArray(parsed.items) ? parsed.items : [],
              assistant_reply_hinglish:
                parsed.assistant_reply_hinglish || "Entry process ho gayi.",
              assistant_reply_phonetic: parsed.assistant_reply_phonetic ?? null,
              whatsapp_receipt_text: parsed.whatsapp_receipt_text ?? null,
              confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.9,
            },
            provider: "gpt-4o-mini",
            latencyMs: Date.now() - start,
            estimatedCostInr: 0.025,
            rawTranscript: transcript,
          };
        }
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  // Zero-cost deterministic Hinglish fallback (never fails!)
  const safeTranscript = transcript || "";
  if (audioBase64 && !safeTranscript) {
    return {
      payload: {
        intent: "UNKNOWN",
        customer_name: null,
        amount: null,
        items: [],
        assistant_reply_hinglish:
          "Audio mila, lekin direct audio transcription ke liye .env mein GEMINI_API_KEY set karein ya browser Speech/Demo Chips use karein.",
        whatsapp_receipt_text: null,
        confidence: 0.4,
        ambiguity_reason: "Direct audio blob requires GEMINI_API_KEY",
      },
      provider: "bolikhata-local-hinglish-v1",
      latencyMs: Math.max(12, Date.now() - start),
      estimatedCostInr: 0.0,
      rawTranscript: "[Audio Clip]",
    };
  }

  const fallbackPayload = parseWithFallback(
    safeTranscript,
    customers,
    inventory,
    noiseSimulated,
    langCode
  );

  return {
    payload: fallbackPayload,
    provider: "bolikhata-local-hinglish-v1",
    latencyMs: Math.max(12, Date.now() - start),
    estimatedCostInr: 0.0,
    rawTranscript: safeTranscript,
  };
}
