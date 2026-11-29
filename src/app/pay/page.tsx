"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ExternalLink, QrCode, ShieldCheck } from "lucide-react";
import { buildUpiLink } from "@/lib/paymentLinks";

function PayPageContent() {
  const params = useSearchParams();
  const upiVpa = params.get("pa") || "guptakirana@okaxis";
  const shopName = params.get("pn") || "Gupta Kirana & General Store";
  const amountInr = Math.max(1, Math.round(Number(params.get("am") || 0)));
  const customerName = params.get("cust") || "Customer";

  const upiLink = buildUpiLink({
    upiVpa,
    shopName,
    amountInr,
    note: `${customerName} BoliKhata`,
  });

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="bg-emerald-700 px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
            <ShieldCheck className="h-4 w-4" />
            BoliKhata Instant UPI Payment
          </div>
          <h1 className="mt-1 text-xl font-extrabold">{shopName}</h1>
          <p className="text-xs text-emerald-100">Customer: {customerName}</p>
        </div>

        <div className="p-6 text-center space-y-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Amount Due</p>
            <p className="text-4xl font-extrabold text-slate-900">₹{amountInr}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 p-5">
            <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <QrCode className="h-4 w-4" />
              Scan with GPay / PhonePe / Paytm
            </div>
            <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <QRCodeSVG value={upiLink} size={200} level="M" />
            </div>
            <p className="mt-3 text-xs font-mono text-slate-500">{upiVpa}</p>
          </div>

          <a
            href={upiLink}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-700 shadow-sm"
          >
            Pay ₹{amountInr} via UPI App
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
          Loading BoliKhata Payment QR...
        </div>
      }
    >
      <PayPageContent />
    </Suspense>
  );
}
