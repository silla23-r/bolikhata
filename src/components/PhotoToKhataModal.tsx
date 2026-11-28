"use client";

import React, { useState } from "react";
import { Camera, CheckCircle2, FileText, Sparkles, Upload, X } from "lucide-react";

interface ExtractedEntry {
  id: string;
  label: string;
  amountInr: number;
  quantity?: number;
  unit?: string;
  phone?: string;
  selected: boolean;
}

export function PhotoToKhataModal({
  isOpen,
  onClose,
  onCommitted,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCommitted: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"KHATA_REGISTER" | "WHOLESALE_BILL">("KHATA_REGISTER");
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [entries, setEntries] = useState<ExtractedEntry[]>([]);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const runSample = async (sampleType: "register" | "bill") => {
    setLoading(true);
    setDoneMsg(null);
    try {
      const res = await fetch("/api/vision/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleType }),
      });
      const data = await res.json();
      setMode(data.mode);
      setTitle(data.title);
      setProvider(data.provider);
      setEntries(data.entries || []);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setDoneMsg(null);
    try {
      // Compress/resize on canvas so mobile camera photos stay well below Vercel's 4.5MB body limit
      const { base64, mimeType } = await new Promise<{
        base64: string;
        mimeType: string;
      }>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || "");
          const img = new Image();
          img.onload = () => {
            const maxDim = 1200;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const scale = maxDim / Math.max(width, height);
              width = Math.round(width * scale);
              height = Math.round(height * scale);
            }
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const compressed = canvas.toDataURL("image/jpeg", 0.8);
              resolve({
                base64: compressed.split(",")[1] || "",
                mimeType: "image/jpeg",
              });
              return;
            }
            resolve({ base64: dataUrl.split(",")[1] || "", mimeType: file.type || "image/jpeg" });
          };
          img.onerror = () => {
            resolve({ base64: dataUrl.split(",")[1] || "", mimeType: file.type || "image/jpeg" });
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/vision/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const data = await res.json();
      setMode(data.mode);
      setTitle(data.title);
      setProvider(data.provider);
      setEntries(data.entries || []);
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    const selected = entries.filter((e) => e.selected);
    if (selected.length === 0) return;
    setLoading(true);
    try {
      const res = await fetch("/api/vision/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, entries: selected }),
      });
      if (res.ok) {
        setDoneMsg(
          mode === "KHATA_REGISTER"
            ? `Imported ${selected.length} paper register entries directly into Customer Ledger!`
            : `Restocked ${selected.length} wholesale bill items into Live Inventory!`
        );
        setEntries([]);
        await onCommitted();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Photo-to-Khata & Wholesale Bill Scanner
              </h3>
              <p className="text-xs text-slate-500">
                Digitize handwritten paper registers or distributor parchis in 3 seconds
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Upload or One-Click Sample */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 p-4 text-center hover:bg-emerald-50">
              <Upload className="h-5 w-5 text-emerald-600" />
              <span className="text-xs font-bold text-emerald-900">Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              onClick={() => runSample("register")}
              disabled={loading}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center hover:border-emerald-400 hover:bg-emerald-50/40"
            >
              <FileText className="h-5 w-5 text-slate-700" />
              <span className="text-xs font-bold text-slate-900">Demo: Paper Khata</span>
              <span className="text-[10px] text-slate-500">3 handwritten dues</span>
            </button>

            <button
              onClick={() => runSample("bill")}
              disabled={loading}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center hover:border-emerald-400 hover:bg-emerald-50/40"
            >
              <Sparkles className="h-5 w-5 text-amber-600" />
              <span className="text-xs font-bold text-slate-900">Demo: Wholesale Bill</span>
              <span className="text-[10px] text-slate-500">Auto-restock SKUs</span>
            </button>
          </div>

          {loading && (
            <p className="text-center text-xs font-semibold text-emerald-700 animate-pulse py-3">
              Extracting handwritten items & numbers...
            </p>
          )}

          {entries.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">{title}</p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Mode: {mode} • Engine: {provider}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  {entries.filter((e) => e.selected).length} Ready
                </span>
              </div>

              <div className="space-y-2">
                {entries.map((entry, idx) => (
                  <label
                    key={entry.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={entry.selected}
                        onChange={() =>
                          setEntries((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: !item.selected } : item
                            )
                          )
                        }
                      />
                      <div>
                        <p className="font-bold text-slate-900">{entry.label}</p>
                        {entry.quantity && (
                          <p className="text-[11px] text-slate-500">
                            +{entry.quantity} {entry.unit}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-emerald-700">
                      ₹{entry.amountInr}
                    </span>
                  </label>
                ))}
              </div>

              <button
                onClick={handleCommit}
                disabled={loading}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                {mode === "KHATA_REGISTER"
                  ? "✓ Digitally Import All to Customer Khata"
                  : "✓ Add All Items to Live Inventory"}
              </button>
            </div>
          )}

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {doneMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
