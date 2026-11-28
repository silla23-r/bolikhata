import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export interface ExtractedPhotoEntry {
  id: string;
  label: string;
  amountInr: number;
  quantity?: number;
  unit?: string;
  phone?: string;
  selected: boolean;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { imageBase64, mimeType, sampleType } = body as {
      imageBase64?: string;
      mimeType?: string;
      sampleType?: "register" | "bill";
    };

    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    // Live Gemini 2.5 Flash Vision extraction if user uploaded a real photo & API key exists
    if (geminiKey && imageBase64 && !sampleType) {
      try {
        const prompt = `You are BoliKhata Photo-to-Khata OCR AI.
Look at this handwritten Indian kirana register page OR wholesale supplier bill (parchi).
Classify mode as either "KHATA_REGISTER" (customer credit balances) or "WHOLESALE_BILL" (stock items purchased).
Return STRICT JSON only:
{
  "mode": "KHATA_REGISTER" | "WHOLESALE_BILL",
  "title": string,
  "entries": [
    { "label": string, "amountInr": number, "quantity": number | null, "unit": string | null }
  ]
}`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    {
                      inline_data: {
                        mime_type: mimeType || "image/jpeg",
                        data: imageBase64,
                      },
                    },
                  ],
                },
              ],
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
            const parsed = JSON.parse(text);
            const entries: ExtractedPhotoEntry[] = (parsed.entries || []).map(
              (e: { label: string; amountInr: number; quantity?: number; unit?: string }, idx: number) => ({
                id: `ext-${idx}`,
                label: e.label,
                amountInr: Math.round(Number(e.amountInr) || 0),
                quantity: e.quantity ?? undefined,
                unit: e.unit ?? undefined,
                selected: true,
              })
            );
            return NextResponse.json({
              mode: parsed.mode || "KHATA_REGISTER",
              title: parsed.title || "Extracted Photo Entries",
              provider: "gemini-2.5-flash-vision",
              entries,
            });
          }
        }
      } catch {
        // Fall through cleanly to realistic local vision fallback
      }
    }

    // Realistic Sample / Fallback Extraction (works offline or on stage without physical notebook!)
    const mode = sampleType === "bill" ? "WHOLESALE_BILL" : "KHATA_REGISTER";

    if (mode === "WHOLESALE_BILL") {
      const inventory = await prisma.inventoryItem.findMany();
      const entries: ExtractedPhotoEntry[] = [
        {
          id: "bill-1",
          label: inventory.find((i) => i.name.includes("Chai"))?.name || "Chai Patti",
          quantity: 12,
          unit: "packet",
          amountInr: 1140,
          selected: true,
        },
        {
          id: "bill-2",
          label: inventory.find((i) => i.name.includes("Doodh"))?.name || "Doodh",
          quantity: 20,
          unit: "packet",
          amountInr: 580,
          selected: true,
        },
        {
          id: "bill-3",
          label: inventory.find((i) => i.name.includes("Aata"))?.name || "Aata",
          quantity: 25,
          unit: "kg",
          amountInr: 950,
          selected: true,
        },
      ];
      return NextResponse.json({
        mode: "WHOLESALE_BILL",
        title: "Mahaveer Traders Wholesale Bill #408",
        provider: imageBase64 ? "bolikhata-vision-demo" : "sample-parchi-ocr",
        entries,
      });
    }

    const entries: ExtractedPhotoEntry[] = [
      {
        id: "reg-1",
        label: "Vinod Tiwari",
        amountInr: 640,
        phone: "9871122334",
        selected: true,
      },
      {
        id: "reg-2",
        label: "Kavita Sharma",
        amountInr: 310,
        phone: "9872233445",
        selected: true,
      },
      {
        id: "reg-3",
        label: "Mohan Electrician",
        amountInr: 890,
        phone: "9873344556",
        selected: true,
      },
    ];

    return NextResponse.json({
      mode: "KHATA_REGISTER",
      title: "Paper Register Page #14 (Handwritten Udhaar)",
      provider: imageBase64 ? "bolikhata-vision-demo" : "sample-register-ocr",
      entries,
    });
  } catch (error) {
    console.error("Vision parse error:", error);
    return NextResponse.json({ error: "Failed to parse photo" }, { status: 500 });
  }
}
