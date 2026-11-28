import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface ContactInput {
  name: string;
  phone: string;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    return digits.slice(-10);
  }
  return digits.slice(-10) || digits;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const contacts = (body.contacts || []) as ContactInput[];

    if (!Array.isArray(contacts) || contacts.length === 0) {
      return NextResponse.json(
        { error: "No contacts provided" },
        { status: 400 }
      );
    }

    const existing = await prisma.customer.findMany();
    const existingPhones = new Set(existing.map((c) => normalizePhone(c.phone)));
    const existingNames = new Set(existing.map((c) => c.name.toLowerCase().trim()));

    let importedCount = 0;
    let skippedCount = 0;

    for (const c of contacts) {
      const cleanName = String(c.name || "").trim();
      const cleanPhone = normalizePhone(String(c.phone || ""));
      if (!cleanName) {
        skippedCount++;
        continue;
      }

      if (
        (cleanPhone && existingPhones.has(cleanPhone)) ||
        existingNames.has(cleanName.toLowerCase())
      ) {
        skippedCount++;
        continue;
      }

      const firstWord = cleanName.toLowerCase().split(" ")[0];
      const aliases = Array.from(
        new Set([cleanName.toLowerCase(), firstWord].filter(Boolean))
      ).join(",");

      await prisma.customer.create({
        data: {
          name: cleanName,
          phone: cleanPhone || "9800000000",
          aliases,
          cachedBalancePaise: 0,
        },
      });

      if (cleanPhone) existingPhones.add(cleanPhone);
      existingNames.add(cleanName.toLowerCase());
      importedCount++;
    }

    return NextResponse.json({ ok: true, importedCount, skippedCount });
  } catch (error) {
    console.error("Import contacts error:", error);
    return NextResponse.json(
      { error: "Failed to import contacts" },
      { status: 500 }
    );
  }
}
