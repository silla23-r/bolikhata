"use client";

import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCheck,
  ExternalLink,
  MessageCircle,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { buildPoliteNudgeMessage, NudgeTone } from "@/lib/riskScoring";
import { buildWhatsAppUrl } from "@/lib/paymentLinks";

interface WhatsAppUpiModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerName: string;
  customerPhone?: string | null;
  amountInr: number;
  receiptText: string;
  upiLink: string;
  whatsappUrl: string | null;
  verificationUrl?: string | null;
  shopName: string;
  upiVpa: string;
}

export function WhatsAppUpiModal({
  isOpen,
  onClose,
  customerName,
  customerPhone,
  amountInr,
  receiptText,
  upiLink,
  whatsappUrl,
  verificationUrl,
  shopName,
  upiVpa,
}: WhatsAppUpiModalProps) {
  const [tone, setTone] = useState<NudgeTone | "receipt">("receipt");

  useEffect(() => {
    if (isOpen) setTone("receipt");
  }, [isOpen]);

  if (!isOpen) return null;

  const activeText =
    tone === "receipt"
      ? receiptText
      : buildPoliteNudgeMessage({
          customerName,
          shopName,
          balanceInr: amountInr,
          tone,
          upiLink,
        });

  const activeWhatsappUrl =
    tone === "receipt"
      ? whatsappUrl
      : customerPhone
      ? buildWhatsAppUrl(customerPhone, activeText)
      : whatsappUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* WhatsApp Header */}
        <div className="flex items-center justify-between bg-emerald-700 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 font-bold">
              {customerName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="font-semibold leading-tight">{customerName}</h3>
              <p className="text-xs text-emerald-100">
                WhatsApp Receipt + Smart Nudge + UPI QR
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-emerald-600 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nudge Tone Selector */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <span className="text-[11px] font-bold text-slate-500 mr-1">Tone:</span>
          {(
            [
              { id: "receipt", label: "Receipt" },
              { id: "polite", label: "Polite 🙏" },
              { id: "salary", label: "Salary-Day" },
              { id: "firm", label: "Firm" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTone(item.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                tone === item.id
                  ? "bg-emerald-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Chat Preview Body */}
        <div className="bg-[#efeae2] p-5 space-y-4">
          <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-none bg-[#d9fdd3] p-4 shadow-sm border border-emerald-200/60">
            <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed break-words">
              {activeText}
            </p>
            <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-slate-500">
              <span>Just now</span>
              <CheckCheck className="h-3.5 w-3.5 text-sky-600" />
            </div>
          </div>

          {verificationUrl && (
            <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 border border-emerald-200 shadow-sm">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">2-Party Dispute-Free Link</span>
              </div>
              <a
                href={verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
              >
                Open Customer View
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* Scannable Live UPI QR Card */}
          <div className="rounded-xl bg-white p-4 text-center shadow-sm border border-slate-200">
            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <QrCode className="h-4 w-4" />
              Scan with GPay / PhonePe / Paytm
            </div>
            <div className="mx-auto inline-flex rounded-xl border border-slate-200 bg-white p-3">
              <QRCodeSVG value={upiLink} size={140} level="M" />
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">₹{amountInr}</p>
            <p className="text-xs text-slate-500">
              {shopName} • <span className="font-mono">{upiVpa}</span>
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-slate-200 bg-white p-4">
          {activeWhatsappUrl ? (
            <a
              href={activeWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              Open in WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <button
              onClick={onClose}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              Receipt Ready
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
