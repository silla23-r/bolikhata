"use client";

import React from "react";
import { Mic, ShieldCheck, Sparkles, Volume2, X } from "lucide-react";

export function WisprFlowModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-600" />
            <h3 className="text-lg font-bold text-slate-900">
              How BoliKhata Solves Noisy Kirana Voice
            </h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-slate-700">
          <div className="flex gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <Mic className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">1. Multi-Modal Zero-Touch Capture</p>
              <p className="text-xs text-slate-600">
                Works hands-free with <strong>Wispr Flow</strong> dictation on counter desktops AND
                via direct WebRTC noise-suppressed browser audio on budget Android phones.
              </p>
            </div>
          </div>

          <div className="flex gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">
                2. Store-Scoped Phonetics + Confidence Gate
              </p>
              <p className="text-xs text-slate-600">
                Injects each shop&apos;s customer roster and SKU aliases. Ambiguous names (like two
                &ldquo;Ramesh&rdquo; customers) pause in a <strong>One-Tap Confirmation Card</strong>{" "}
                instead of corrupting ledger balances.
              </p>
            </div>
          </div>

          <div className="flex gap-3 rounded-xl bg-slate-50 p-3 border border-slate-200">
            <Volume2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">
                3. All 22+ Indian Languages (Audio, Scripts &amp; Numerals)
              </p>
              <p className="text-xs text-slate-600">
                Supports Speech Recognition, TTS Audio Readback, native scripts (Devanagari,
                Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu, Ol Chiki,
                Meitei, etc.), and automatic Indic numeral conversion (२५० / ۲۵۰ / ௨௫௦ → 250).
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
