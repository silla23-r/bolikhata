"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, IndianRupee, Play, Square, Volume2, X } from "lucide-react";
import { formatIndicDigits, getIndicLanguage } from "@/lib/indicLanguages";
import { speakIndic, stopAllSpeech } from "@/lib/speechPlayer";

interface BriefingData {
  shopName: string;
  todaySalesInr: number;
  todayCashInr: number;
  todayCreditInr: number;
  todayRecoveredInr: number;
  estProfitInr: number;
  totalUdhaarInr: number;
  lowStockItems: Array<{ name: string; stockQty: number; unit: string }>;
  highRiskCount: number;
  audioScriptHinglish: string;
  audioScriptPhonetic?: string;
}

export function MunimBriefingModal({
  isOpen,
  onClose,
  langCode = "hinglish",
  useNativeDigits = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  langCode?: string;
  useNativeDigits?: boolean;
}) {
  const [data, setData] = useState<BriefingData | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const langConfig = getIndicLanguage(langCode);

  const playBriefing = useCallback(
    async (nativeText: string, phoneticText?: string) => {
      await speakIndic({
        nativeText,
        phoneticText,
        langCode,
        enabled: true,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [langCode]
  );

  const stopBriefing = useCallback(() => {
    stopAllSpeech();
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopBriefing();
      return;
    }
    fetch(`/api/briefing/eod?lang=${encodeURIComponent(langCode)}`)
      .then((r) => r.json())
      .then((d: BriefingData) => {
        setData(d);
        if (d.audioScriptHinglish) {
          playBriefing(d.audioScriptHinglish, d.audioScriptPhonetic);
        }
      })
      .catch(console.error);
  }, [isOpen, langCode, playBriefing, stopBriefing]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-emerald-800 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-5 w-5 text-emerald-300" />
            <div>
              <h3 className="font-bold leading-tight">
                Munim Ji — {langConfig.nativeName} Audio Briefing
              </h3>
              <p className="text-xs text-emerald-200">
                {data?.shopName || "Daily Closing Summary"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopBriefing();
              onClose();
            }}
            className="rounded-lg p-1.5 hover:bg-emerald-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {data ? (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-medium text-slate-500">Today&apos;s Sales</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  ₹{formatIndicDigits(data.todaySalesInr, langCode, useNativeDigits)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <p className="text-[11px] font-medium text-emerald-700">Est. Profit (~18%)</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-800">
                  ₹{formatIndicDigits(data.estProfitInr, langCode, useNativeDigits)}
                </p>
              </div>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                <p className="text-[11px] font-medium text-sky-700">Recovered</p>
                <p className="mt-1 text-xl font-extrabold text-sky-900">
                  ₹{formatIndicDigits(data.todayRecoveredInr, langCode, useNativeDigits)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-900">
                  Spoken Munim Ji Summary ({langConfig.nativeName})
                </span>
                {isSpeaking ? (
                  <button
                    onClick={stopBriefing}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white"
                  >
                    <Square className="h-3 w-3" />
                    Stop Audio
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      playBriefing(data.audioScriptHinglish, data.audioScriptPhonetic)
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                  >
                    <Play className="h-3 w-3" />
                    Play Audio
                  </button>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-800">
                &ldquo;{data.audioScriptHinglish}&rdquo;
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                <IndianRupee className="h-4 w-4 text-rose-500" />
                Total Market Udhaar:{" "}
                <strong>
                  ₹{formatIndicDigits(data.totalUdhaarInr, langCode, useNativeDigits)}
                </strong>
              </span>
              <span className="flex items-center gap-1 font-semibold text-amber-700">
                <AlertTriangle className="h-4 w-4" />
                {data.highRiskCount} Overdue • {data.lowStockItems.length} Low Stock
              </span>
            </div>
          </div>
        ) : (
          <p className="p-6 text-center text-sm text-slate-500">
            Preparing your closing hisaab...
          </p>
        )}
      </div>
    </div>
  );
}
