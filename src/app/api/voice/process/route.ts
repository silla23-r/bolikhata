import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { enrichItemsWithCatalog, matchCustomer } from "@/lib/entityMatcher";
import {
  buildPayPageUrl,
  buildUpiLink,
  buildWhatsAppUrl,
  executeLedgerAction,
  reverseTransaction,
} from "@/lib/ledgerService";
import { calculateCustomerRisk } from "@/lib/riskScoring";
import { getIndicLanguage } from "@/lib/indicLanguages";
import { parseVoiceInput } from "@/lib/voiceParser";
import { InputSource, VoiceProcessResponse } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    let transcript = "";
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let inputSource: InputSource = "WISPR_FLOW";
    let noiseSimulated = false;
    let langCode = "hinglish";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audioFile = formData.get("audio");
      const src = formData.get("inputSource");
      const noise = formData.get("noiseSimulated");
      const langParam = formData.get("langCode");
      if (typeof src === "string") inputSource = src as InputSource;
      if (noise === "true") noiseSimulated = true;
      if (typeof langParam === "string" && langParam) langCode = langParam;
      if (audioFile instanceof Blob) {
        const buffer = Buffer.from(await audioFile.arrayBuffer());
        audioBase64 = buffer.toString("base64");
        audioMimeType = audioFile.type || "audio/webm";
      }
      const fallbackText = formData.get("transcript");
      if (typeof fallbackText === "string") transcript = fallbackText;
    } else {
      const body = await req.json();
      transcript = String(body.transcript || "").trim();
      inputSource = (body.inputSource as InputSource) || "WISPR_FLOW";
      noiseSimulated = Boolean(body.noiseSimulated);
      if (typeof body.langCode === "string" && body.langCode) {
        langCode = body.langCode;
      }
    }

    const [merchant, customers, inventory] = await Promise.all([
      prisma.merchant.findFirst(),
      prisma.customer.findMany(),
      prisma.inventoryItem.findMany(),
    ]);

    const parseResult = await parseVoiceInput({
      transcript,
      audioBase64,
      audioMimeType,
      customers,
      inventory,
      noiseSimulated,
      langCode,
    });

    const langConfig = getIndicLanguage(langCode);
    const parsed = parseResult.payload;

    // Enrich items & auto-price from catalog
    const { enrichedItems, computedTotalInr } = enrichItemsWithCatalog(
      parsed.items,
      inventory
    );
    parsed.items = enrichedItems;

    if ((parsed.amount === null || parsed.amount === 0) && computedTotalInr > 0) {
      parsed.amount = computedTotalInr;
      const itemSummary = enrichedItems
        .map((i) => `${i.quantity} ${i.unit} ${i.name}`)
        .join(", ");
      if (parsed.intent === "ADD_CREDIT") {
        const r = langConfig.templates.creditReply(
          parsed.customer_name ?? "Grahak",
          String(computedTotalInr),
          itemSummary
        );
        parsed.assistant_reply_hinglish = r.native;
        parsed.assistant_reply_phonetic = r.phonetic;
        parsed.whatsapp_receipt_text = `${r.native} — ${merchant?.shopName ?? "Gupta Kirana"}`;
      }
    }

    // 1. Handle Low Confidence / Noisy / Unknown
    if (parsed.intent === "UNKNOWN" || parsed.confidence < 0.55) {
      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript || "[Noisy / Unclear Audio]",
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "REJECTED",
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      const response: VoiceProcessResponse = {
        status: "REJECTED",
        voiceLogId: log.id,
        parsed,
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      };
      return NextResponse.json(response);
    }

    // 2. Handle Conversational Queries
    if (parsed.intent === "QUERY_LOW_STOCK") {
      const lowItems = inventory.filter((i) => i.stockQty <= i.lowStockThreshold);
      const replyObj =
        lowItems.length > 0
          ? langConfig.templates.lowStockReply(
              lowItems.map((i) => `${i.name} (${i.stockQty} ${i.unit})`).join(", ")
            )
          : langConfig.templates.lowStockClearReply;
      parsed.assistant_reply_hinglish = replyObj.native;
      parsed.assistant_reply_phonetic = replyObj.phonetic;

      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript,
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "AUTO_COMMITTED",
          finalJson: JSON.stringify(parsed),
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      return NextResponse.json({
        status: "QUERY_RESULT",
        voiceLogId: log.id,
        parsed,
        queryData: {
          lowStockItems: lowItems.map((i) => ({
            name: i.name,
            stockQty: i.stockQty,
            unit: i.unit,
          })),
        },
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      } satisfies VoiceProcessResponse);
    }

    if (parsed.intent === "QUERY_BALANCE") {
      const custMatch = matchCustomer(parsed.customer_name, customers);
      const matchedList = custMatch.exactCustomer
        ? [custMatch.exactCustomer]
        : custMatch.candidates.length > 0
        ? customers.filter((c) => custMatch.candidates.some((cand) => cand.id === c.id))
        : customers.filter((c) => c.cachedBalancePaise > 0);

      const balObj =
        matchedList.length === 1
          ? langConfig.templates.balanceSingleReply(
              matchedList[0].name,
              String(Math.round(matchedList[0].cachedBalancePaise / 100))
            )
          : langConfig.templates.balanceAllReply(matchedList.length);
      parsed.assistant_reply_hinglish = balObj.native;
      parsed.assistant_reply_phonetic = balObj.phonetic;

      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript,
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "AUTO_COMMITTED",
          finalJson: JSON.stringify(parsed),
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      return NextResponse.json({
        status: "QUERY_RESULT",
        voiceLogId: log.id,
        parsed,
        queryData: {
          customers: matchedList.map((c) => ({
            name: c.name,
            balanceInr: Math.round(c.cachedBalancePaise / 100),
            phone: c.phone,
          })),
        },
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      } satisfies VoiceProcessResponse);
    }

    // 2b. Handle Wholesaler Reorder & EOD Munim Briefing intents
    if (parsed.intent === "WHOLESALER_REORDER" || parsed.intent === "EOD_SUMMARY") {
      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript,
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "AUTO_COMMITTED",
          finalJson: JSON.stringify(parsed),
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      return NextResponse.json({
        status: "QUERY_RESULT",
        voiceLogId: log.id,
        parsed,
        queryData: {
          openModal:
            parsed.intent === "WHOLESALER_REORDER"
              ? "WHOLESALER_REORDER"
              : "EOD_BRIEFING",
        },
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      } satisfies VoiceProcessResponse);
    }

    // 3. Handle Voice Undo
    if (parsed.intent === "UNDO_LAST") {
      const latestTx = await prisma.transaction.findFirst({
        where: { isReversed: false, type: { not: "REVERSAL" } },
        orderBy: { createdAt: "desc" },
      });

      if (!latestTx) {
        parsed.assistant_reply_hinglish = "Undo karne ke liye koi recent entry nahi mili.";
        return NextResponse.json({
          status: "QUERY_RESULT",
          voiceLogId: "none",
          parsed,
          telemetry: {
            provider: parseResult.provider,
            latencyMs: parseResult.latencyMs,
            estimatedCostInr: parseResult.estimatedCostInr,
            confidence: parsed.confidence,
          },
        } satisfies VoiceProcessResponse);
      }

      await reverseTransaction(latestTx.id);
      parsed.assistant_reply_hinglish = langConfig.templates.undoDoneReply.native;
      parsed.assistant_reply_phonetic = langConfig.templates.undoDoneReply.phonetic;

      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript,
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "UNDONE",
          finalJson: JSON.stringify(parsed),
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      return NextResponse.json({
        status: "AUTO_COMMITTED",
        voiceLogId: log.id,
        transactionId: latestTx.id,
        parsed,
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      } satisfies VoiceProcessResponse);
    }

    // 4. Transactional Intents: Customer Matching & Confidence Gate
    const needsCustomer =
      parsed.intent === "ADD_CREDIT" || parsed.intent === "RECORD_PAYMENT";
    const custMatch = needsCustomer
      ? matchCustomer(parsed.customer_name, customers)
      : { exactCustomer: null, candidates: [], isAmbiguous: false };

    if (custMatch.exactCustomer) {
      parsed.customer_name = custMatch.exactCustomer.name;
      parsed.customer_id = custMatch.exactCustomer.id;
      if (parsed.intent === "ADD_CREDIT") {
        const risk = calculateCustomerRisk(
          custMatch.exactCustomer.cachedBalancePaise,
          custMatch.exactCustomer.lastTxAt
        );
        if (risk.level === "HIGH" && risk.warningText) {
          parsed.risk_warning = risk.warningText;
        }
      }
    }

    const shouldPauseForConfirmation =
      parsed.confidence < 0.85 ||
      custMatch.isAmbiguous ||
      Boolean(parsed.risk_warning) ||
      (needsCustomer && !custMatch.exactCustomer) ||
      ((parsed.intent === "ADD_CREDIT" ||
        parsed.intent === "RECORD_PAYMENT" ||
        parsed.intent === "CASH_SALE") &&
        (!parsed.amount || parsed.amount <= 0));

    if (shouldPauseForConfirmation) {
      if (parsed.risk_warning) {
        parsed.ambiguity_reason = parsed.risk_warning;
      } else if (custMatch.isAmbiguous) {
        parsed.ambiguity_reason = `Multiple customers matched "${parsed.customer_name}". Please tap to confirm.`;
      } else if (needsCustomer && !custMatch.exactCustomer) {
        parsed.ambiguity_reason = parsed.customer_name
          ? `"${parsed.customer_name}" is a new customer. Confirm to create & save.`
          : "Customer name unclear. Select or confirm below.";
      } else if (!parsed.amount || parsed.amount <= 0) {
        parsed.ambiguity_reason = "Amount not detected clearly. Please confirm ₹ amount.";
      } else {
        parsed.ambiguity_reason = "Medium confidence parse. One-tap verification required.";
      }

      const log = await prisma.voiceLog.create({
        data: {
          inputSource,
          rawTranscript: parseResult.rawTranscript,
          noiseSimulated,
          aiPredictionJson: JSON.stringify(parsed),
          confidence: parsed.confidence,
          resolutionStatus: "USER_CONFIRMED", // Will update to CONFIRMED/EDITED upon tap
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
        },
      });

      return NextResponse.json({
        status: "NEEDS_CONFIRMATION",
        voiceLogId: log.id,
        parsed,
        customerCandidates:
          custMatch.candidates.length > 0
            ? custMatch.candidates
            : customers.slice(0, 4).map((c) => ({
                id: c.id,
                name: c.name,
                phone: c.phone,
                cachedBalancePaise: c.cachedBalancePaise,
                score: 0.5,
              })),
        telemetry: {
          provider: parseResult.provider,
          latencyMs: parseResult.latencyMs,
          estimatedCostInr: parseResult.estimatedCostInr,
          confidence: parsed.confidence,
        },
      } satisfies VoiceProcessResponse);
    }

    // 5. High Confidence & Unambiguous -> Atomic Auto-Commit!
    const createdTx = await executeLedgerAction({
      payload: parsed,
      rawTranscript: parseResult.rawTranscript,
      customerId: custMatch.exactCustomer?.id,
    });

    const log = await prisma.voiceLog.create({
      data: {
        inputSource,
        rawTranscript: parseResult.rawTranscript,
        noiseSimulated,
        aiPredictionJson: JSON.stringify(parsed),
        confidence: parsed.confidence,
        resolutionStatus: "AUTO_COMMITTED",
        finalJson: JSON.stringify(parsed),
        latencyMs: parseResult.latencyMs,
        estimatedCostInr: parseResult.estimatedCostInr,
      },
    });

    const amountInr = parsed.amount || 0;
    const verificationUrl =
      parsed.intent === "ADD_CREDIT" ? `/verify/${createdTx.id}` : null;
    const upiLink =
      amountInr > 0 && merchant
        ? buildUpiLink({
            upiVpa: merchant.upiVpa,
            shopName: merchant.shopName,
            amountInr,
            note: `${parsed.customer_name || "Customer"} BoliKhata`,
          })
        : null;

    const payPageUrl =
      amountInr > 0 && merchant
        ? buildPayPageUrl({
            origin: req.nextUrl.origin,
            upiVpa: merchant.upiVpa,
            shopName: merchant.shopName,
            amountInr,
            customerName: parsed.customer_name || "Customer",
          })
        : null;

    const baseReceipt =
      parsed.whatsapp_receipt_text ||
      `Namaste ${parsed.customer_name || "ji"}, ${merchant?.shopName || "Gupta Kirana"} mein ₹${amountInr} ki entry darj hui.`;

    const receiptParts = [baseReceipt];
    if (payPageUrl) receiptParts.push(`Scan & Pay QR: ${payPageUrl}`);
    if (verificationUrl) receiptParts.push(`Verify Entry: ${req.nextUrl.origin}${verificationUrl}`);
    const receiptText = receiptParts.join("\n\n");

    const whatsappUrl =
      custMatch.exactCustomer?.phone && receiptText
        ? buildWhatsAppUrl(custMatch.exactCustomer.phone, receiptText)
        : null;

    return NextResponse.json({
      status: "AUTO_COMMITTED",
      voiceLogId: log.id,
      transactionId: createdTx.id,
      verificationUrl,
      parsed: {
        ...parsed,
        whatsapp_receipt_text: receiptText,
      },
      upiLink,
      whatsappUrl,
      customerPhone: custMatch.exactCustomer?.phone ?? null,
      telemetry: {
        provider: parseResult.provider,
        latencyMs: parseResult.latencyMs,
        estimatedCostInr: parseResult.estimatedCostInr,
        confidence: parsed.confidence,
      },
    } satisfies VoiceProcessResponse);
  } catch (error) {
    console.error("Voice process error:", error);
    return NextResponse.json(
      { error: "Failed to process voice command" },
      { status: 500 }
    );
  }
}
