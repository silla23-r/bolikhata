import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildUpiLink,
  buildWhatsAppUrl,
  executeLedgerAction,
} from "@/lib/ledgerService";
import { ParsedVoicePayload } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { voiceLogId, confirmedPayload, customerId, wasEdited } = body as {
      voiceLogId: string;
      confirmedPayload: ParsedVoicePayload;
      customerId?: string | null;
      wasEdited?: boolean;
    };

    const [merchant, log] = await Promise.all([
      prisma.merchant.findFirst(),
      prisma.voiceLog.findUnique({ where: { id: voiceLogId } }),
    ]);

    const rawTranscript = log?.rawTranscript || "One-tap confirmation";
    const createdTx = await executeLedgerAction({
      payload: confirmedPayload,
      rawTranscript,
      customerId,
    });

    if (log) {
      await prisma.voiceLog.update({
        where: { id: log.id },
        data: {
          resolutionStatus: wasEdited ? "USER_EDITED" : "USER_CONFIRMED",
          finalJson: JSON.stringify(confirmedPayload),
        },
      });
    }

    const amountInr = confirmedPayload.amount || 0;
    const verificationUrl =
      confirmedPayload.intent === "ADD_CREDIT" ? `/verify/${createdTx.id}` : null;
    const upiLink =
      amountInr > 0 && merchant
        ? buildUpiLink({
            upiVpa: merchant.upiVpa,
            shopName: merchant.shopName,
            amountInr,
            note: `${confirmedPayload.customer_name || "Customer"} BoliKhata`,
          })
        : null;

    const customer = createdTx.customer;
    const baseReceipt =
      confirmedPayload.whatsapp_receipt_text ||
      `Namaste ${customer?.name || confirmedPayload.customer_name || "ji"}, ${merchant?.shopName || "Gupta Kirana"} mein ₹${amountInr} ki entry darj hui.`;

    const receiptText = verificationUrl
      ? `${baseReceipt}\n\nVerify Entry: ${req.nextUrl.origin}${verificationUrl}`
      : baseReceipt;

    const whatsappUrl = customer?.phone
      ? buildWhatsAppUrl(customer.phone, `${receiptText}\nUPI Link: ${upiLink || ""}`)
      : null;

    return NextResponse.json({
      status: "AUTO_COMMITTED",
      transactionId: createdTx.id,
      verificationUrl,
      parsed: {
        ...confirmedPayload,
        customer_name: customer?.name || confirmedPayload.customer_name,
        whatsapp_receipt_text: receiptText,
      },
      upiLink,
      whatsappUrl,
      customerPhone: customer?.phone ?? null,
    });
  } catch (error) {
    console.error("Voice confirm error:", error);
    return NextResponse.json(
      { error: "Failed to confirm entry" },
      { status: 500 }
    );
  }
}
