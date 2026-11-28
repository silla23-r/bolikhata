"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ExternalLink, MessageCircle, PackageCheck, Truck, X } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/paymentLinks";

interface LowStockItem {
  id: string;
  name: string;
  unit: string;
  stockQty: number;
  lowStockThreshold: number;
  pricePerUnitPaise: number;
}

export function WholesalerReorderModal({
  isOpen,
  onClose,
  shopName,
  distributorName,
  distributorPhone,
  inventory,
}: {
  isOpen: boolean;
  onClose: () => void;
  shopName: string;
  distributorName: string;
  distributorPhone: string;
  inventory: LowStockItem[];
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [orderSent, setOrderSent] = useState(false);

  const lowStockItems = inventory.filter((i) => i.stockQty <= i.lowStockThreshold);
  const displayItems = useMemo(
    () => (lowStockItems.length > 0 ? lowStockItems : inventory.slice(0, 3)),
    [lowStockItems, inventory]
  );

  useEffect(() => {
    if (!isOpen) return;
    setOrderSent(false);
    const initial: Record<string, number> = {};
    for (const item of displayItems) {
      initial[item.id] = item.unit === "kg" ? 20 : 15;
    }
    setQuantities(initial);
  }, [isOpen, displayItems]);

  if (!isOpen) return null;

  const orderLines = displayItems
    .filter((item) => (quantities[item.id] || 0) > 0)
    .map((item, idx) => `${idx + 1}. ${item.name} — ${quantities[item.id]} ${item.unit}`);

  const estWholesaleCost = displayItems.reduce((sum, item) => {
    const qty = quantities[item.id] || 0;
    const wholesaleUnit = Math.round((item.pricePerUnitPaise / 100) * 0.85);
    return sum + qty * wholesaleUnit;
  }, 0);

  const poText = `Namaste ${distributorName} 🙏\n*${shopName}* ki taraf se naya stock order:\n\n${orderLines.join(
    "\n"
  )}\n\nEstimated Bill: ~₹${estWholesaleCost}\nKripya subah delivery bhej dein. Dhanyavaad!`;

  const waUrl = buildWhatsAppUrl(distributorPhone, poText);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="font-bold leading-tight">1-Tap Wholesaler WhatsApp Reorder</h3>
              <p className="text-xs text-slate-300">
                To: {distributorName} (+91 {distributorPhone})
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {lowStockItems.length > 0
                ? `Auto-Detected ${lowStockItems.length} Low-Stock Items`
                : "Suggested Restock Items"}
            </p>
            {displayItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.name}</p>
                  <p className="text-xs text-rose-600">
                    Current Stock: {item.stockQty} {item.unit}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={quantities[item.id] ?? 10}
                    onChange={(e) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [item.id]: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm font-bold"
                  />
                  <span className="text-xs font-medium text-slate-600">{item.unit}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#efeae2] p-3.5 border border-slate-200">
            <p className="mb-1 text-[11px] font-bold text-emerald-800">
              WhatsApp Purchase Order Preview (~₹{estWholesaleCost} wholesale est.)
            </p>
            <p className="whitespace-pre-line text-xs text-slate-800">{poText}</p>
          </div>

          {orderSent && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              <PackageCheck className="h-4 w-4" />
              Purchase order logged & dispatched to {distributorName}!
            </div>
          )}

          <div className="flex items-center gap-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOrderSent(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              Send Order on WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
