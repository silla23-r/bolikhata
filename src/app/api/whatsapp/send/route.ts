import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { buildUpiLink } from "@/lib/paymentLinks";

function formatE164India(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("91") ? digits : `91${digits}`;
}

/**
 * Automated WhatsApp Dispatcher (Meta WhatsApp Cloud API or Twilio WhatsApp).
 * Sends:
 *  1) Udhaar reminder message
 *  2) Scannable UPI QR Code PNG attached right with the message
 * If credentials are not set, returns `{ configured: false }` so the UI triggers
 * the free browser Share / Auto-Copy QR + WhatsApp Web flow.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      phone,
      customerName,
      shopName,
      upiVpa,
      amountInr,
      messageText,
    } = body as {
      phone: string;
      customerName: string;
      shopName: string;
      upiVpa: string;
      amountInr: number;
      messageText: string;
    };

    if (!phone || !messageText) {
      return NextResponse.json(
        { error: "Phone and messageText are required" },
        { status: 400 }
      );
    }

    const toPhone = formatE164India(phone);
    const qrUrl = `${req.nextUrl.origin}/api/qr?${new URLSearchParams({
      pa: upiVpa,
      pn: shopName,
      am: String(Math.max(1, Math.round(amountInr))),
      cust: customerName || "Customer",
    }).toString()}`;

    // 1. Meta WhatsApp Cloud API (Upload QR PNG + Send Message with Attached QR Image)
    const waToken = process.env.WHATSAPP_TOKEN?.trim();
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

    if (waToken && waPhoneId) {
      const upiLink = buildUpiLink({
        upiVpa,
        shopName,
        amountInr,
        note: `${customerName || "Customer"} BoliKhata`,
      });
      const pngBuffer = await QRCode.toBuffer(upiLink, {
        type: "png",
        width: 512,
        margin: 2,
      });

      // Upload PNG media to Meta Graph API
      const formData = new FormData();
      formData.append("messaging_product", "whatsapp");
      formData.append(
        "file",
        new Blob([new Uint8Array(pngBuffer)], { type: "image/png" }),
        "bolikhata-qr.png"
      );

      const uploadRes = await fetch(
        `https://graph.facebook.com/v20.0/${waPhoneId}/media`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${waToken}` },
          body: formData,
        }
      );

      if (uploadRes.ok) {
        const uploaded = await uploadRes.json();
        const mediaId = uploaded.id;

        // Send message with QR image attached + reminder text as caption
        const msgRes = await fetch(
          `https://graph.facebook.com/v20.0/${waPhoneId}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${waToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: toPhone,
              type: "image",
              image: {
                id: mediaId,
                caption: messageText,
              },
            }),
          }
        );

        if (msgRes.ok) {
          return NextResponse.json({
            configured: true,
            sent: true,
            provider: "meta-whatsapp-cloud",
          });
        }
      }
    }

    // 2. Twilio WhatsApp API (Sends Message + QR MediaUrl)
    const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();

    if (twilioSid && twilioToken && twilioFrom) {
      const params = new URLSearchParams({
        From: twilioFrom.startsWith("whatsapp:") ? twilioFrom : `whatsapp:${twilioFrom}`,
        To: `whatsapp:+${toPhone}`,
        Body: messageText,
        MediaUrl: qrUrl,
      });

      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );

      if (twRes.ok) {
        return NextResponse.json({
          configured: true,
          sent: true,
          provider: "twilio-whatsapp",
        });
      }
    }

    return NextResponse.json({ configured: false, sent: false, qrUrl });
  } catch (error) {
    console.error("WhatsApp send error:", error);
    return NextResponse.json(
      { error: "Failed to send WhatsApp message" },
      { status: 500 }
    );
  }
}
