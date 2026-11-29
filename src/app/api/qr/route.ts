import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { buildUpiLink } from "@/lib/paymentLinks";

/**
 * Generates a real PNG UPI QR Code image (`image/png`) over HTTPS.
 * Used for WhatsApp OpenGraph previews, WhatsApp Cloud API media attachments,
 * and direct QR image sharing.
 */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const upiVpa = sp.get("pa") || "guptakirana@okaxis";
    const shopName = sp.get("pn") || "Gupta Kirana & General Store";
    const amountInr = Math.max(1, Math.round(Number(sp.get("am") || 1)));
    const customerName = sp.get("cust") || "Customer";

    const upiLink = buildUpiLink({
      upiVpa,
      shopName,
      amountInr,
      note: `${customerName} BoliKhata`,
    });

    const pngBuffer = await QRCode.toBuffer(upiLink, {
      type: "png",
      width: 512,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    });

    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("QR generation error:", error);
    return NextResponse.json({ error: "Failed to generate QR PNG" }, { status: 500 });
  }
}
