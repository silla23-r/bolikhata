"use client";

import React, { useState } from "react";
import { CheckCircle2, PackagePlus, X } from "lucide-react";

const PRESETS = [
  {
    name: "Maggi Noodles",
    unit: "packet",
    stockQty: 24,
    pricePerUnitInr: 14,
    lowStockThreshold: 5,
    aliases: "maggi,maggie,noodles",
  },
  {
    name: "Surf Excel",
    unit: "kg",
    stockQty: 10,
    pricePerUnitInr: 135,
    lowStockThreshold: 4,
    aliases: "surf,detergent,sabun,powder",
  },
  {
    name: "Amul Butter",
    unit: "packet",
    stockQty: 8,
    pricePerUnitInr: 56,
    lowStockThreshold: 3,
    aliases: "butter,makkhan,amul",
  },
];

export function AddInventoryModal({
  isOpen,
  onClose,
  onAdded,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAdded: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("packet");
  const [stockQty, setStockQty] = useState("10");
  const [pricePerUnitInr, setPricePerUnitInr] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [aliases, setAliases] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setUnit(p.unit);
    setStockQty(String(p.stockQty));
    setPricePerUnitInr(String(p.pricePerUnitInr));
    setLowStockThreshold(String(p.lowStockThreshold));
    setAliases(p.aliases);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          unit,
          stockQty: Number(stockQty) || 0,
          pricePerUnitInr: Number(pricePerUnitInr) || 0,
          lowStockThreshold: Number(lowStockThreshold) || 5,
          aliases: aliases.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to add item");
        return;
      }

      setSuccessMsg(
        `"${data.item.name}" added to store! Voice commands will now auto-price and deduct its stock.`
      );
      setName("");
      setPricePerUnitInr("");
      setAliases("");
      await onAdded();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Add Store Inventory Item
              </h3>
              <p className="text-xs text-slate-500">
                New items work instantly with Voice Auto-Pricing & Stock Deduction
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Quick Presets */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Quick Kirana Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                >
                  + {p.name} (₹{p.pricePerUnitInr})
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Maggi Noodles, Tata Salt, Amul Ghee"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Price per Unit (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={pricePerUnitInr}
                  onChange={(e) => setPricePerUnitInr(e.target.value)}
                  placeholder="e.g. 50"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Unit
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="packet">packet</option>
                  <option value="kg">kg</option>
                  <option value="litre">litre</option>
                  <option value="bottle">bottle</option>
                  <option value="piece">piece</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Opening Stock Qty
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Low Stock Alert Below
                </label>
                <input
                  type="number"
                  min="0"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Voice / Hinglish Aliases (optional)
              </label>
              <input
                type="text"
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                placeholder="e.g. namak, salt, tata namak"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs font-semibold text-rose-700">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {successMsg}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "+ Save Item to Store"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
