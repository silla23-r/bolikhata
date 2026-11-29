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
  Send,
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
  const [isSending, setIsSending] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTone("receipt");
      setQrStatus(null);
      setCopiedImg(false);
      setIsSending(false);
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

  // Never display raw upi:// links in WhatsApp text; ensure clean clickable /pay link
  const sanitizedReceipt = receiptText.replace(/upi:\/\/pay\S+/gi, payPageUrl);

  const activeText =
    tone === "receipt"
      ? sanitizedReceipt
      : buildPoliteNudgeMessage({
          customerName,
          shopName,
          balanceInr: amountInr,
          tone,
          payPageUrl,
        });

  const activeWhatsappUrl = customerPhone
    ? buildWhatsAppUrl(customerPhone, activeText)
    : whatsappUrl;

  /** Generates a branded 480x600 Receipt + Scannable UPI QR PNG Blob for WhatsApp attachment */
  const generateReceiptCardBlob = async (): Promise<Blob | null> => {
    const qrCanvas = qrContainerRef.current?.querySelector("canvas");
    if (!qrCanvas) return null;

    const card = document.createElement("canvas");
    card.width = 480;
    card.height = 600;
    const ctx = card.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, card.width, card.height);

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

    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(110, 232, 260, 260);
    ctx.drawImage(qrCanvas, 128, 250, 224, 224);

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

  const copyBlobToClipboard = async (blob: Blob): Promise<boolean> => {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopiedImg(true);
        return true;
      }
    } catch {
      // Clipboard API blocked or unsupported
    }
    return false;
  };

  const handleCopyQrImage = async () => {
    setQrStatus(null);
    const blob = await generateReceiptCardBlob();
    if (!blob) return;

    const ok = await copyBlobToClipboard(blob);
    if (ok) {
      setQrStatus("QR image copied! Press Ctrl+V inside WhatsApp chat to attach the QR.");
    } else {
      await handleDownloadQr();
    }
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
        setQrStatus("1-Message + 2-QR Code shared successfully!");
        return;
      } catch {
        // Fallback below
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
    setQrStatus("QR Receipt PNG downloaded! Attach it with your WhatsApp message.");
  };

  /**
   * 1-Click Send Message + QR Attached:
   * 1. Tries automated WhatsApp Cloud API / Twilio (/api/whatsapp/send) if configured.
   * 2. On mobile, invokes Web Share with BOTH message text + PNG QR file attached.
   * 3. On desktop, auto-copies QR PNG to clipboard + opens WhatsApp chat pre-filled with message
   *    (WhatsApp link preview also displays /api/qr when deployed on HTTPS!).
   */
  const handleSendMessageAndQr = async () => {
    setIsSending(true);
    setQrStatus(null);
    try {
      if (customerPhone) {
        const res = await fetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: customerPhone,
            customerName,
            shopName,
            upiVpa,
            amountInr,
            messageText: activeText,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sent) {
            setQrStatus(
              `✓ Message + Attached QR Image sent automatically to ${customerName} (${data.provider})!`
            );
            return;
          }
        }
      }

      const blob = await generateReceiptCardBlob();
      if (blob) {
        const file = new File([blob], `bolikhata-qr.png`, { type: "image/png" });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({
              title: `${shopName} — ₹${amountInr} Udhaar Reminder`,
              text: activeText,
              files: [file],
            });
            setQrStatus("✓ Sent Message + Attached QR Code!");
            return;
          } catch {
            // Fall through to clipboard + wa.me
          }
        }

        const copied = await copyBlobToClipboard(blob);
        if (copied) {
          setQrStatus(
            "1) Reminder message opened in WhatsApp • 2) QR image auto-copied — press Ctrl+V in WhatsApp to attach the QR!"
          );
        } else {
          setQrStatus(
            "Reminder message opened in WhatsApp with clickable QR link. Tap PNG to attach the QR image manually."
          );
        }
      }

      if (activeWhatsappUrl) {
        window.open(activeWhatsappUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setIsSending(false);
    }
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
                1. Message + 2. QR Code Attached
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

        {/* Chat Preview Body: 1) Message Bubble + 2) Attached QR Bubble */}
        <div className="bg-[#efeae2] p-4 space-y-3">
          {/* 1. Reminder Message Bubble */}
          <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-none bg-[#d9fdd3] p-3.5 shadow-sm border border-emerald-200/60">
            <span className="inline-block mb-1 rounded bg-emerald-700/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
              1. Reminder Message
            </span>
            <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed break-words">
              {activeText}
            </p>
            <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] text-slate-500">
              <span>Just now</span>
              <CheckCheck className="h-3.5 w-3.5 text-sky-600" />
            </div>
          </div>

          {/* 2. Attached QR Image Bubble */}
          <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-none bg-[#d9fdd3] p-3 shadow-sm border border-emerald-200/60">
            <span className="inline-block mb-2 rounded bg-emerald-700/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
              2. Attached QR Code Image
            </span>
            <div className="rounded-xl bg-white p-3.5 text-center border border-slate-200">
              <div className="mb-1.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                <QrCode className="h-3.5 w-3.5" />
                Scan with GPay / PhonePe / Paytm
              </div>
              <div
                ref={qrContainerRef}
                className="mx-auto inline-flex rounded-xl border border-slate-200 bg-white p-2.5"
              >
                <QRCodeCanvas value={upiLink} size={144} level="M" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900">₹{amountInr}</p>
              <p className="text-[11px] text-slate-500">
                {shopName} • <span className="font-mono">{upiVpa}</span>
              </p>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyQrImage}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
              >
                {copiedImg ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3 text-emerald-400" />
                )}
                {copiedImg ? "Copied! Ctrl+V" : "Copy QR"}
              </button>
              <button
                type="button"
                onClick={handleShareQr}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Share2 className="h-3 w-3" />
                Share Image
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" />
                PNG
              </button>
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

          {qrStatus && (
            <div className="rounded-xl bg-white border border-emerald-300 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 shadow-sm">
              {qrStatus}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2.5 border-t border-slate-200 bg-white p-4">
          <button
            type="button"
            onClick={handleSendMessageAndQr}
            disabled={isSending}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50"
          >
            {isSending ? (
              <>
                <Send className="h-4 w-4 animate-pulse" />
                Sending...
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" />
                Send Message + QR
              </>
            )}
          </button>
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
