"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";

interface VerifyResponse {
  transaction: {
    id: string;
    type: string;
    amountPaise: number;
    rawTranscript: string;
    verificationStatus: "PENDING" | "CONFIRMED" | "DISPUTED";
    createdAt: string;
    customer: { name: string; phone: string } | null;
    items: Array<{
      id: string;
      itemNameSnapshot: string;
      quantity: number;
      unit: string;
      lineTotalPaise: number;
    }>;
  };
  merchant: { shopName: string; upiVpa: string };
  upiLink: string | null;
}

export default function VerifyReceiptPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<VerifyResponse | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/transactions/${params.id}/verify`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [params?.id]);

  const handleAction = async (action: "CONFIRMED" | "DISPUTED") => {
    if (!data) return;
    const res = await fetch(`/api/transactions/${data.transaction.id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const updated = await res.json();
      setData((prev) =>
        prev
          ? {
              ...prev,
              transaction: {
                ...prev.transaction,
                verificationStatus: updated.transaction.verificationStatus,
              },
            }
          : null
      );
      setStatusMsg(
        action === "CONFIRMED"
          ? "Dhanyavaad! Aapne is udhaar parchi ko confirm kar diya hai."
          : "Aapka dispute note dukan-daar ko bhej diya gaya hai."
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading BoliKhata Digital Receipt...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="rounded-2xl bg-white p-6 shadow border border-slate-200 text-center">
          <p className="font-bold text-slate-900">Receipt Not Found</p>
          <p className="text-xs text-slate-500 mt-1">This digital receipt link may have expired.</p>
        </div>
      </div>
    );
  }

  const tx = data.transaction;
  const amountInr = Math.round(tx.amountPaise / 100);

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="bg-emerald-700 px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
            <ShieldCheck className="h-4 w-4" />
            BoliKhata Dispute-Free Digital Receipt
          </div>
          <h1 className="mt-1 text-xl font-extrabold">{data.merchant.shopName}</h1>
          <p className="text-xs text-emerald-100">
            Customer: {tx.customer?.name || "Valued Customer"}
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Recorded Amount</p>
              <p className="text-3xl font-extrabold text-slate-900">₹{amountInr}</p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                tx.verificationStatus === "CONFIRMED"
                  ? "bg-emerald-100 text-emerald-800"
                  : tx.verificationStatus === "DISPUTED"
                  ? "bg-rose-100 text-rose-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {tx.verificationStatus === "CONFIRMED"
                ? "✓ Customer Verified"
                : tx.verificationStatus === "DISPUTED"
                ? "⚠ Disputed"
                : "⏳ Awaiting Confirmation"}
            </span>
          </div>

          {tx.items.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-500 uppercase">Items</p>
              {tx.items.map((it) => (
                <div
                  key={it.id}
                  className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {it.quantity} {it.unit} {it.itemNameSnapshot}
                  </span>
                  <span className="font-bold text-slate-700">
                    ₹{Math.round(it.lineTotalPaise / 100)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {data.upiLink && (
            <div className="rounded-2xl border border-slate-200 p-4 text-center">
              <p className="text-xs font-semibold text-slate-600 mb-2">
                Scan to Pay Immediately via UPI
              </p>
              <div className="inline-flex rounded-xl border border-slate-200 p-2">
                <QRCodeSVG value={data.upiLink} size={130} />
              </div>
              <p className="mt-1.5 text-[11px] font-mono text-slate-500">
                {data.merchant.upiVpa}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleAction("CONFIRMED")}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Haan, Sahi Hai
            </button>
            <button
              onClick={() => handleAction("DISPUTED")}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <AlertTriangle className="h-4 w-4" />
              Kuch Galat Hai
            </button>
          </div>

          {statusMsg && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 text-center">
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
