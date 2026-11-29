"use client";

import React, { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  Check,
  CheckCheck,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  QrCode,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import { buildPoliteNudgeMessage, NudgeTone } from "@/lib/riskScoring";
import { buildPayPageUrl, buildWhatsAppUrl } from "@/lib/paymentLinks";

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
  const [qrStatus, setQrStatus] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTone("receipt");
      setQrStatus(null);
      setCopiedImg(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const payPageUrl = buildPayPageUrl({
    origin,
    upiVpa,
    shopName,
    amountInr,
    customerName,
  });

  const activeText =
    tone === "receipt"
      ? receiptText
      : buildPoliteNudgeMessage({
          customerName,
          shopName,
          balanceInr: amountInr,
          tone,
          payPageUrl,
        });

  const activeWhatsappUrl =
    tone === "receipt"
      ? whatsappUrl
      : customerPhone
      ? buildWhatsAppUrl(customerPhone, activeText)
      : whatsappUrl;

  /** Generates a branded 480x600 Receipt + Scannable UPI QR PNG Blob for WhatsApp sharing */
  const generateReceiptCardBlob = async (): Promise<Blob | null> => {
    const qrCanvas = qrContainerRef.current?.querySelector("canvas");
    if (!qrCanvas) return null;

    const card = document.createElement("canvas");
    card.width = 480;
    card.height = 600;
    const ctx = card.getContext("2d");
    if (!ctx) return null;

    // White background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, card.width, card.height);

    // Emerald header
    ctx.fillStyle = "#047857";
    ctx.fillRect(0, 0, card.width, 118);

    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BOLIKHATA DIGITAL PAYMENT RECEIPT", 240, 36);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(shopName.slice(0, 34), 240, 72);

    ctx.fillStyle = "#d1fae5";
    ctx.font = "15px sans-serif";
    ctx.fillText(`Customer: ${customerName}`, 240, 100);

    // Amount box
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(40, 138, 400, 74);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 138, 400, 74);

    ctx.fillStyle = "#64748b";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("TOTAL AMOUNT DUE", 240, 162);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(`₹${amountInr}`, 240, 200);

    // QR frame + QR image
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(110, 232, 260, 260);
    ctx.drawImage(qrCanvas, 128, 250, 224, 224);

    // UPI ID + Footer
    ctx.fillStyle = "#047857";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("Scan with GPay / PhonePe / Paytm", 240, 524);

    ctx.fillStyle = "#475569";
    ctx.font = "14px monospace";
    ctx.fillText(upiVpa, 240, 552);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px sans-serif";
    ctx.fillText("Powered by BoliKhata", 240, 580);

    return new Promise((resolve) => card.toBlob((b) => resolve(b), "image/png"));
  };

  const handleCopyQrImage = async () => {
    setQrStatus(null);
    const blob = await generateReceiptCardBlob();
    if (!blob) return;

    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopiedImg(true);
        setQrStatus("QR Receipt Image copied! Open WhatsApp and press Ctrl+V (Paste) to send the QR directly.");
        return;
      }
    } catch {
      // Fallback to download below
    }
    await handleDownloadQr();
  };

  const handleShareQr = async () => {
    setQrStatus(null);
    const blob = await generateReceiptCardBlob();
    if (!blob) return;
    const file = new File([blob], `bolikhata-${customerName.replace(/\s+/g, "-")}.png`, {
      type: "image/png",
    });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `${shopName} — ₹${amountInr} Payment QR`,
          text: activeText,
          files: [file],
        });
        return;
      } catch {
        // User canceled or unsupported
      }
    }
    await handleCopyQrImage();
  };

  const handleDownloadQr = async () => {
    const blob = await generateReceiptCardBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bolikhata-qr-${customerName.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setQrStatus("QR Receipt PNG downloaded! Attach it in WhatsApp.");
  };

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
                WhatsApp Receipt + Shareable UPI QR Image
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
            <div
              ref={qrContainerRef}
              className="mx-auto inline-flex rounded-xl border border-slate-200 bg-white p-3"
            >
              <QRCodeCanvas value={upiLink} size={156} level="M" />
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">₹{amountInr}</p>
            <p className="text-xs text-slate-500">
              {shopName} • <span className="font-mono">{upiVpa}</span>
            </p>

            {/* Direct QR Image Actions for WhatsApp */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyQrImage}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                {copiedImg ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-emerald-400" />
                )}
                {copiedImg ? "Copied! Paste in WhatsApp" : "Copy QR Image"}
              </button>
              <button
                type="button"
                onClick={handleShareQr}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share QR
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Download QR Receipt PNG"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
            </div>
            {qrStatus && (
              <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800">
                {qrStatus}
              </p>
            )}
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
              Open WhatsApp Chat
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
