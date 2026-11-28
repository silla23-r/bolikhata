import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface CommitEntry {
  label: string;
  amountInr: number;
  quantity?: number;
  unit?: string;
  phone?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mode, entries } = body as {
      mode: "KHATA_REGISTER" | "WHOLESALE_BILL";
      entries: CommitEntry[];
    };

    if (!Array.isArray(entries) || entries.length === 0) {
      return NextResponse.json({ error: "No entries selected" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      if (mode === "KHATA_REGISTER") {
        for (const entry of entries) {
          const amountPaise = Math.round((entry.amountInr || 0) * 100);
          const existing = await tx.customer.findFirst({
            where: { name: entry.label },
          });

          const customer =
            existing ??
            (await tx.customer.create({
              data: {
                name: entry.label,
                phone: entry.phone || "9870001111",
                aliases: entry.label.toLowerCase(),
                cachedBalancePaise: 0,
              },
            }));

          await tx.customer.update({
            where: { id: customer.id },
            data: {
              cachedBalancePaise: { increment: amountPaise },
              lastTxAt: new Date(),
            },
          });

          await tx.transaction.create({
            data: {
              type: "ADD_CREDIT",
              customerId: customer.id,
              amountPaise,
              rawTranscript: `Photo-to-Khata import: ${entry.label} ₹${entry.amountInr}`,
              parsedJson: JSON.stringify(entry),
              confidence: 0.94,
              verificationStatus: "PENDING",
              verificationToken: Math.random().toString(36).substring(2, 8),
            },
          });
        }
      } else {
        // WHOLESALE_BILL -> Restock Inventory
        let totalBillPaise = 0;
        const createdItems: Array<{
          inventoryItemId: string;
          itemNameSnapshot: string;
          quantity: number;
          unit: string;
          lineTotalPaise: number;
        }> = [];

        for (const entry of entries) {
          const qty = entry.quantity || 1;
          const linePaise = Math.round((entry.amountInr || 0) * 100);
          totalBillPaise += linePaise;

          const existingItem = await tx.inventoryItem.findFirst({
            where: { name: entry.label },
          });

          const invItem = existingItem
            ? await tx.inventoryItem.update({
                where: { id: existingItem.id },
                data: { stockQty: { increment: qty } },
              })
            : await tx.inventoryItem.create({
                data: {
                  name: entry.label,
                  aliases: entry.label.toLowerCase(),
                  unit: entry.unit || "unit",
                  stockQty: qty,
                  lowStockThreshold: 5,
                  pricePerUnitPaise: Math.round(linePaise / Math.max(1, qty)),
                },
              });

          createdItems.push({
            inventoryItemId: invItem.id,
            itemNameSnapshot: invItem.name,
            quantity: qty,
            unit: invItem.unit,
            lineTotalPaise: linePaise,
          });
        }

        await tx.transaction.create({
          data: {
            type: "RESTOCK_INVENTORY",
            amountPaise: totalBillPaise,
            rawTranscript: `Photo-to-Khata Wholesale Bill (${entries.length} items)`,
            parsedJson: JSON.stringify(entries),
            confidence: 0.95,
            verificationStatus: "CONFIRMED",
            items: { create: createdItems },
          },
        });
      }
    });

    return NextResponse.json({ ok: true, count: entries.length });
  } catch (error) {
    console.error("Vision commit error:", error);
    return NextResponse.json({ error: "Failed to commit photo entries" }, { status: 500 });
  }
}
