import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const inventory = await prisma.inventoryItem.findMany({
      orderBy: [{ stockQty: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ inventory });
  } catch (error) {
    console.error("Inventory GET error:", error);
    return NextResponse.json({ error: "Failed to load inventory" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const unit = String(body.unit || "packet").trim();
    const stockQty = Math.max(0, Number(body.stockQty ?? 0));
    const lowStockThreshold = Math.max(0, Number(body.lowStockThreshold ?? 5));
    const pricePerUnitInr = Math.max(0, Number(body.pricePerUnitInr ?? 0));
    const customAliases = String(body.aliases || "").trim();

    if (!name) {
      return NextResponse.json(
        { error: "Item name is required" },
        { status: 400 }
      );
    }

    const allItems = await prisma.inventoryItem.findMany();
    const duplicate = allItems.find(
      (i) => i.name.toLowerCase().trim() === name.toLowerCase()
    );

    if (duplicate) {
      return NextResponse.json(
        { error: `"${duplicate.name}" already exists in your inventory.` },
        { status: 409 }
      );
    }

    const autoAliases = Array.from(
      new Set([
        name.toLowerCase(),
        ...name.toLowerCase().split(/\s+/),
        ...customAliases
          .toLowerCase()
          .split(",")
          .map((s) => s.trim()),
      ].filter(Boolean))
    ).join(",");

    const item = await prisma.inventoryItem.create({
      data: {
        name,
        aliases: autoAliases,
        unit,
        stockQty,
        lowStockThreshold,
        pricePerUnitPaise: Math.round(pricePerUnitInr * 100),
      },
    });

    return NextResponse.json({ ok: true, item });
  } catch (error) {
    console.error("Inventory POST error:", error);
    return NextResponse.json(
      { error: "Failed to add inventory item" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, deltaQty } = body as { id: string; deltaQty: number };
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        stockQty: Math.max(0, Number((existing.stockQty + deltaQty).toFixed(2))),
      },
    });
    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("Inventory PATCH error:", error);
    return NextResponse.json({ error: "Failed to update stock" }, { status: 500 });
  }
}
