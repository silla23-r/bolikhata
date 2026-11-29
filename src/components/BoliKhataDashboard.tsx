"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { CustomerPassbookDrawer } from "./CustomerPassbookDrawer";
import { InvestorTelemetryDrawer } from "./InvestorTelemetryDrawer";
import { WhatsAppUpiModal } from "./WhatsAppUpiModal";
import { WisprFlowModal } from "./WisprFlowModal";
import { ImportContactsModal } from "./ImportContactsModal";
import { WholesalerReorderModal } from "./WholesalerReorderModal";
import { PhotoToKhataModal } from "./PhotoToKhataModal";
import { MunimBriefingModal } from "./MunimBriefingModal";
import { AddInventoryModal } from "./AddInventoryModal";
import { CustomerCandidate, CustomerRiskProfile, InputSource, VoiceProcessResponse } from "@/lib/types";
import { buildPayPageUrl, buildUpiLink, buildWhatsAppUrl } from "@/lib/paymentLinks";
import { formatIndicDigits, getIndicLanguage, INDIC_LANGUAGES } from "@/lib/indicLanguages";
import { speakIndic, stopAllSpeech } from "@/lib/speechPlayer";

interface DashboardData {
  merchant: {
    id: string;
    shopName: string;
    ownerName: string;
    upiVpa: string;
    phone: string;
    distributorName: string;
    distributorPhone: string;
  };
  kpis: {
    totalPendingUdhaarInr: number;
    todaySalesInr: number;
    todayRecoveredInr: number;
    lowStockCount: number;
    highRiskCount: number;
    accuracyRate: number;
    timeSavedMinutes: number;
  };
  customers: Array<{
    id: string;
    name: string;
    phone: string;
    cachedBalancePaise: number;
    lastTxAt: string;
    riskProfile?: CustomerRiskProfile;
  }>;
  inventory: Array<{
    id: string;
    name: string;
    unit: string;
    stockQty: number;
    lowStockThreshold: number;
    pricePerUnitPaise: number;
  }>;
  transactions: Array<{
    id: string;
    type: string;
    amountPaise: number;
    rawTranscript: string;
    isReversed: boolean;
    createdAt: string;
    customer: { id: string; name: string } | null;
    items: Array<{
      id: string;
      itemNameSnapshot: string;
      quantity: number;
      unit: string;
    }>;
  }>;
}

interface DemoChip {
  label: string;
  badge: string;
  transcript: string;
  noiseSimulated?: boolean;
}

const DEMO_CHIPS: DemoChip[] = [
  {
    label: "Sharma ji: 2kg Aata + 1 Chai (Auto-Price)",
    badge: "Credit + Stock",
    transcript: "Sharma ji ke khaate mein 2 kilo aata aur 1 chai patti likh do",
  },
  {
    label: "Ambiguous 'Ramesh' (Risk Demo)",
    badge: "1-Tap Disambiguate",
    transcript: "Ramesh ke khaate mein 250 rupaye likh do, 2 kilo chini",
  },
  {
    label: "Ramesh Kumar ne 500 jama kiye",
    badge: "Payment Recovery",
    transcript: "Ramesh Kumar ne 500 rupaye jama kar diye",
  },
  {
    label: "Kaunse saaman khatam hone wale hain?",
    badge: "Voice Query",
    transcript: "Kaunse saaman khatam hone wale hain?",
  },
  {
    label: "20kg Chini + 15 Doodh stock add",
    badge: "Restock",
    transcript: "20 kilo chini aur 15 packet doodh stock mein add karo",
  },
  {
    label: "Kam saaman distributor ko order kar do",
    badge: "B2B Reorder",
    transcript: "Kam saaman distributor ko order kar do",
  },
  {
    label: "Munim ji aaj ka poora hisaab sunao",
    badge: "EOD Audio",
    transcript: "Munim ji aaj ka poora hisaab sunao",
  },
  {
    label: "Noisy Counter Audio Test",
    badge: "Noise Gate",
    transcript: "uhh... horn...",
    noiseSimulated: true,
  },
];

export function BoliKhataDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [speechActive, setSpeechActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [lang, setLang] = useState<string>("hinglish");
  const [useNativeDigits, setUseNativeDigits] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const activeLang = getIndicLanguage(lang);
  const isRtl = lang === "ur" || lang === "ks" || lang === "sd";
  const fmtNum = (val: number | string) => formatIndicDigits(val, lang, useNativeDigits);
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<string[]>([]);

  const [lastResult, setLastResult] = useState<VoiceProcessResponse | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");
  const [undoBannerTxId, setUndoBannerTxId] = useState<string | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [showWisprModal, setShowWisprModal] = useState(false);
  const [showImportContacts, setShowImportContacts] = useState(false);
  const [showReorderModal, setShowReorderModal] = useState(false);
  const [showPhotoToKhata, setShowPhotoToKhata] = useState(false);
  const [showMunimBriefing, setShowMunimBriefing] = useState(false);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [telemetryRefresh, setTelemetryRefresh] = useState(0);
  const [whatsAppModal, setWhatsAppModal] = useState<{
    isOpen: boolean;
    customerName: string;
    customerPhone?: string | null;
    amountInr: number;
    receiptText: string;
    upiLink: string;
    whatsappUrl: string | null;
    verificationUrl?: string | null;
  }>({
    isOpen: false,
    customerName: "",
    customerPhone: null,
    amountInr: 0,
    receiptText: "",
    upiLink: "",
    whatsappUrl: null,
    verificationUrl: null,
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) {
        setLoadError("Could not reach BoliKhata server/database. Check connection and retry.");
        return;
      }
      const json = await res.json();
      setData(json);
    } catch {
      setLoadError("Network error while loading dashboard.");
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    const savedQueue = localStorage.getItem("bolikhata_offline_queue");
    if (savedQueue) {
      try {
        setOfflineQueue(JSON.parse(savedQueue));
      } catch {
        // ignore
      }
    }
  }, [fetchDashboard]);

  const speakResponse = useCallback(
    async (nativeText: string, phoneticText?: string | null, overrideLang?: string) => {
      const targetLang = overrideLang || lang;
      const result = await speakIndic({
        nativeText,
        phoneticText,
        langCode: targetLang,
        enabled: ttsEnabled,
      });
      if (result.engine !== "silent") {
        const l = getIndicLanguage(targetLang);
        setVoiceStatus(`${l.nativeName} • ${result.engine}`);
      }
    },
    [ttsEnabled, lang]
  );

  const handleLanguageChange = (nextCode: string) => {
    setLang(nextCode);
    setUseNativeDigits(nextCode !== "hinglish" && nextCode !== "en");
    const nextCfg = getIndicLanguage(nextCode);
    speakResponse(nextCfg.templates.greeting, nextCfg.templates.greetingPhonetic, nextCode);
  };

  const handleVoiceSubmit = async (
    textOverride?: string,
    source: InputSource = "WISPR_FLOW",
    noiseSimulated = false
  ) => {
    const text = (textOverride ?? transcript).trim();
    if (!text && !noiseSimulated) return;

    if (offlineMode) {
      const nextQueue = [...offlineQueue, text];
      setOfflineQueue(nextQueue);
      localStorage.setItem("bolikhata_offline_queue", JSON.stringify(nextQueue));
      setTranscript("");
      speakResponse(
        activeLang.templates.offlineQueued.native,
        activeLang.templates.offlineQueued.phonetic
      );
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetch("/api/voice/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: text,
          inputSource: source,
          noiseSimulated,
          langCode: lang,
        }),
      });
      const result: VoiceProcessResponse = await res.json();
      setLastResult(result);
      setTelemetryRefresh((n) => n + 1);

      if (result.status === "NEEDS_CONFIRMATION") {
        setSelectedCandidateId(result.customerCandidates?.[0]?.id ?? null);
        setEditAmount(String(result.parsed.amount ?? ""));
        speakResponse(
          activeLang.templates.confirmPrompt.native,
          activeLang.templates.confirmPrompt.phonetic
        );
      } else {
        setSelectedCandidateId(null);
        if (result.transactionId) {
          setUndoBannerTxId(result.transactionId);
        }
        if (result.queryData?.openModal === "WHOLESALER_REORDER") {
          setShowReorderModal(true);
          speakResponse(
            result.parsed.assistant_reply_hinglish,
            result.parsed.assistant_reply_phonetic
          );
        } else if (result.queryData?.openModal === "EOD_BRIEFING") {
          setShowMunimBriefing(true);
        } else {
          speakResponse(
            result.parsed.assistant_reply_hinglish,
            result.parsed.assistant_reply_phonetic
          );
        }
        await fetchDashboard();
      }
      if (!textOverride) setTranscript("");
    } finally {
      setIsProcessing(false);
    }
  };

  // Sync offline queue automatically when toggling back online
  const handleToggleOffline = async () => {
    const nextOffline = !offlineMode;
    setOfflineMode(nextOffline);
    if (!nextOffline && offlineQueue.length > 0) {
      setIsProcessing(true);
      for (const item of offlineQueue) {
        await fetch("/api/voice/process", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: item,
            inputSource: "WISPR_FLOW",
            langCode: lang,
          }),
        });
      }
      setOfflineQueue([]);
      localStorage.removeItem("bolikhata_offline_queue");
      await fetchDashboard();
      setTelemetryRefresh((n) => n + 1);
      setIsProcessing(false);
      speakResponse(
        activeLang.templates.offlineSynced.native,
        activeLang.templates.offlineSynced.phonetic
      );
    }
  };

  // Confirm disambiguated / edited card
  const handleConfirmCard = async () => {
    if (!lastResult) return;
    setIsProcessing(true);
    try {
      const chosenCandidate: CustomerCandidate | undefined =
        lastResult.customerCandidates?.find((c) => c.id === selectedCandidateId);
      const finalAmount = Number(editAmount) || lastResult.parsed.amount || 0;
      const wasEdited =
        finalAmount !== (lastResult.parsed.amount || 0) ||
        Boolean(
          chosenCandidate &&
            chosenCandidate.name.toLowerCase() !==
              (lastResult.parsed.customer_name || "").toLowerCase()
        );

      const confirmedPayload = {
        ...lastResult.parsed,
        customer_name: chosenCandidate?.name || lastResult.parsed.customer_name,
        customer_id: chosenCandidate?.id || null,
        amount: finalAmount,
      };

      const res = await fetch("/api/voice/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voiceLogId: lastResult.voiceLogId,
          confirmedPayload,
          customerId: chosenCandidate?.id || null,
          wasEdited,
        }),
      });
      const confirmed = await res.json();
      const savedReply = activeLang.templates.confirmSavedReply(
        confirmed.parsed.customer_name || "Customer",
        String(finalAmount)
      );
      setLastResult({
        ...lastResult,
        status: "AUTO_COMMITTED",
        transactionId: confirmed.transactionId,
        verificationUrl: confirmed.verificationUrl,
        parsed: {
          ...confirmed.parsed,
          assistant_reply_hinglish: savedReply.native,
          assistant_reply_phonetic: savedReply.phonetic,
        },
        upiLink: confirmed.upiLink,
        whatsappUrl: confirmed.whatsappUrl,
        customerPhone: confirmed.customerPhone,
      });
      setUndoBannerTxId(confirmed.transactionId);
      setTelemetryRefresh((n) => n + 1);
      speakResponse(savedReply.native, savedReply.phonetic);
      await fetchDashboard();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUndo = async (txId: string) => {
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/transactions/${txId}/reverse`, {
        method: "POST",
      });
      if (res.ok) {
        setUndoBannerTxId(null);
        setLastResult(null);
        setTelemetryRefresh((n) => n + 1);
        speakResponse(
          activeLang.templates.undoDoneReply.native,
          activeLang.templates.undoDoneReply.phonetic
        );
        await fetchDashboard();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // WebRTC Noise-Suppressed Mic Recording OR Web Speech Fallback
  const handleMicToggle = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const SpeechRec =
      typeof window !== "undefined"
        ? (window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition
        : null;

    if (SpeechRec && !speechActive) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const recognition = new (SpeechRec as any)();
        recognition.lang = activeLang.bcp47;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        setSpeechActive(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          const spoken = event.results?.[0]?.[0]?.transcript || "";
          setTranscript(spoken);
          setSpeechActive(false);
          if (spoken) handleVoiceSubmit(spoken, "WEB_SPEECH");
        };
        recognition.onerror = () => setSpeechActive(false);
        recognition.onend = () => setSpeechActive(false);
        recognition.start();
        return;
      } catch {
        setSpeechActive(false);
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const formData = new FormData();
        formData.append("audio", blob, "voice.webm");
        formData.append("inputSource", "MIC_AUDIO");
        formData.append("langCode", lang);
        setIsProcessing(true);
        const res = await fetch("/api/voice/process", {
          method: "POST",
          body: formData,
        });
        const result: VoiceProcessResponse = await res.json();
        setLastResult(result);
        setIsProcessing(false);
        await fetchDashboard();
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      alert("Microphone permission unavailable. You can type or dictate with Wispr Flow directly.");
    }
  };

  const openWhatsAppForCustomer = (cust: {
    name: string;
    phone: string;
    balanceInr: number;
    customText?: string;
  }) => {
    if (!data) return;
    const upi = buildUpiLink({
      upiVpa: data.merchant.upiVpa,
      shopName: data.merchant.shopName,
      amountInr: cust.balanceInr,
      note: `${cust.name} BoliKhata`,
    });
    const payPageUrl = buildPayPageUrl({
      origin: typeof window !== "undefined" ? window.location.origin : "",
      upiVpa: data.merchant.upiVpa,
      shopName: data.merchant.shopName,
      amountInr: cust.balanceInr,
      customerName: cust.name,
    });
    const text =
      cust.customText ||
      `Namaste ${cust.name}, ${data.merchant.shopName} mein aapka kul udhaar ₹${cust.balanceInr} baaki hai. Kripya niche diye link par QR scan karke payment karein:\n${payPageUrl}\n\nDhanyavaad!`;
    setWhatsAppModal({
      isOpen: true,
      customerName: cust.name,
      customerPhone: cust.phone,
      amountInr: cust.balanceInr,
      receiptText: text,
      upiLink: upi,
      whatsappUrl: buildWhatsAppUrl(cust.phone, text),
      verificationUrl: null,
    });
  };

  const handleResetDemo = async () => {
    setIsProcessing(true);
    await fetch("/api/demo/reset", { method: "POST" });
    setLastResult(null);
    setUndoBannerTxId(null);
    setTelemetryRefresh((n) => n + 1);
    await fetchDashboard();
    setIsProcessing(false);
  };

  const handleAdjustStock = async (id: string, deltaQty: number) => {
    const res = await fetch("/api/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, deltaQty }),
    });
    if (res.ok) {
      await fetchDashboard();
    }
  };

  const filteredCustomers =
    data?.customers.filter((c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-14">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm font-extrabold text-lg">
              बो
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  BoliKhata
                </h1>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {data?.merchant.shopName || "Gupta Kirana Store"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {activeLang.tagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowPhotoToKhata(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Camera className="h-3.5 w-3.5" />
              Photo-to-Khata
            </button>

            <button
              onClick={() => setShowMunimBriefing(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Munim Briefing
            </button>

            <button
              onClick={() => setShowWisprModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Voice Stack
            </button>

            <select
              value={lang}
              onChange={(e) => handleLanguageChange(e.target.value)}
              aria-label="Select Indian Language"
              className="rounded-xl border border-emerald-300 bg-emerald-50/60 px-2.5 py-1.5 text-xs font-bold text-emerald-950 focus:border-emerald-600 focus:outline-none"
            >
              {INDIC_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>

            <button
              onClick={() => setUseNativeDigits(!useNativeDigits)}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                useNativeDigits
                  ? "border-emerald-300 bg-emerald-100 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
              title="Toggle Native Indian Script Numerals vs 123"
            >
              {activeLang.digits[1]}
              {activeLang.digits[2]}
              {activeLang.digits[3]}
            </button>

            <button
              onClick={() => {
                const next = !ttsEnabled;
                setTtsEnabled(next);
                if (!next) {
                  stopAllSpeech();
                  setVoiceStatus(null);
                } else {
                  speakResponse(
                    activeLang.templates.greeting,
                    activeLang.templates.greetingPhonetic
                  );
                }
              }}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                ttsEnabled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-500"
              }`}
              title="Toggle Voice Confirmation in Selected Language"
            >
              {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {voiceStatus ? voiceStatus : "TTS"}
            </button>

            <button
              onClick={handleToggleOffline}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                offlineMode
                  ? "border-amber-300 bg-amber-100 text-amber-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {offlineMode ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5 text-emerald-600" />}
              {offlineMode ? `Offline (${offlineQueue.length})` : "Online"}
            </button>

            <button
              onClick={() => setShowTelemetry(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Investor Metrics
            </button>

            <button
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              title="Reset Demo Data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6">
        {loadError && (
          <div className="flex items-center justify-between rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            <span>{loadError}</span>
            <button
              onClick={fetchDashboard}
              className="rounded-lg bg-rose-600 px-3 py-1 text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}
        {/* 1. KPI Summary Strip */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{activeLang.labels.pendingUdhaar}</span>
              <IndianRupee className="h-4 w-4 text-rose-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              ₹{data ? fmtNum(data.kpis.totalPendingUdhaarInr.toLocaleString("en-IN")) : "—"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Across {fmtNum(data?.customers.length ?? 0)} customers
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{activeLang.labels.todaySales}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-700">
              ₹{data ? fmtNum(data.kpis.todaySalesInr.toLocaleString("en-IN")) : "—"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              ₹{fmtNum(data?.kpis.todayRecoveredInr ?? 0)} recovered today
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{activeLang.labels.lowStockAlerts}</span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-amber-600">
              {fmtNum(data?.kpis.lowStockCount ?? 0)} Items
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Below {fmtNum(5)}-unit safety threshold
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
              <span>AI Parse & Time Saved</span>
              <Sparkles className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-900">
              {fmtNum(data?.kpis.accuracyRate ?? 94)}% Clean
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              ~{fmtNum(data?.kpis.timeSavedMinutes ?? 24)} mins saved vs register
            </p>
          </div>
        </section>

        {/* 2. Hero Voice Command Bar + Quick Demo Chips */}
        <section className="rounded-3xl border-2 border-emerald-500/30 bg-white p-5 shadow-md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <input
                ref={inputRef}
                autoFocus
                dir={isRtl ? "rtl" : "ltr"}
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleVoiceSubmit();
                }}
                placeholder={activeLang.labels.placeholder}
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-4 pl-5 pr-14 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                onClick={() => handleVoiceSubmit()}
                disabled={isProcessing}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl bg-emerald-600 p-2.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                title="Process Command"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={handleMicToggle}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-bold text-white shadow-sm transition ${
                isRecording || speechActive
                  ? "animate-pulse bg-rose-600 hover:bg-rose-700"
                  : "bg-slate-900 hover:bg-slate-800"
              }`}
            >
              {isRecording || speechActive ? (
                <>
                  <MicOff className="h-5 w-5" />
                  {activeLang.labels.listening}
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5 text-emerald-400" />
                  {activeLang.labels.speakBtn} ({activeLang.nativeName})
                </>
              )}
            </button>
          </div>

          {/* Quick Demo & Edge-Case Chips */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 mr-1">
              Quick Demo & Risk Scenarios:
            </span>
            <button
              disabled={isProcessing}
              onClick={() => handleVoiceSubmit(activeLang.sampleCommand, "DEMO_CHIP")}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeLang.nativeName}
              </span>
              {activeLang.sampleCommand}
            </button>
            {DEMO_CHIPS.map((chip) => (
              <button
                key={chip.label}
                disabled={isProcessing}
                onClick={() =>
                  handleVoiceSubmit(chip.transcript, "DEMO_CHIP", chip.noiseSimulated)
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900 transition"
              >
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  {chip.badge}
                </span>
                {chip.label}
              </button>
            ))}
          </div>

          {/* Dynamic Confirmation / Disambiguation / Action Result Stage */}
          {lastResult && (
            <div className="mt-4">
              {lastResult.status === "NEEDS_CONFIRMATION" && (
                <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5 text-amber-700" />
                      <h3 className="text-sm font-bold text-amber-950">
                        One-Tap Verification Needed ({Math.round(lastResult.telemetry.confidence * 100)}% Confidence)
                      </h3>
                    </div>
                    <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      {lastResult.parsed.ambiguity_reason}
                    </span>
                  </div>

                  {/* Customer Candidate Chips */}
                  {lastResult.customerCandidates &&
                    lastResult.customerCandidates.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1.5 text-xs font-semibold text-amber-900">
                          Select Customer:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {lastResult.customerCandidates.map((cand) => (
                            <button
                              key={cand.id}
                              onClick={() => setSelectedCandidateId(cand.id)}
                              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                selectedCandidateId === cand.id
                                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                                  : "border-amber-300 bg-white text-slate-800 hover:bg-amber-100"
                              }`}
                            >
                              {cand.name} (Due: ₹{Math.round(cand.cachedBalancePaise / 100)})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Editable Amount + Confirm */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-white px-3 py-2">
                      <span className="text-xs font-semibold text-slate-500">₹ Amount:</span>
                      <input
                        type="number"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-24 text-sm font-bold text-slate-900 focus:outline-none"
                      />
                    </div>
                    <button
                      onClick={handleConfirmCard}
                      disabled={isProcessing}
                      className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      ✓ Confirm & Save
                    </button>
                    <button
                      onClick={() => setLastResult(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {lastResult.status === "REJECTED" && (
                <div className="flex items-center justify-between rounded-2xl border border-rose-300 bg-rose-50 p-4">
                  <div>
                    <p className="text-sm font-bold text-rose-900">
                      Noise Gate Triggered ({Math.round(lastResult.telemetry.confidence * 100)}% Clarity)
                    </p>
                    <p className="text-xs text-rose-700">
                      {lastResult.parsed.assistant_reply_hinglish}
                    </p>
                  </div>
                  <button
                    onClick={() => setLastResult(null)}
                    className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {(lastResult.status === "AUTO_COMMITTED" ||
                lastResult.status === "QUERY_RESULT") && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {lastResult.parsed.intent}
                        </span>
                        <span className="text-xs font-medium text-emerald-800">
                          {lastResult.telemetry.provider} • {lastResult.telemetry.latencyMs}ms •{" "}
                          {Math.round(lastResult.telemetry.confidence * 100)}% conf
                        </span>
                      </div>
                      <p className="text-base font-bold text-slate-900">
                        {lastResult.parsed.assistant_reply_hinglish}
                      </p>
                      {lastResult.parsed.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {lastResult.parsed.items.map((it, idx) => (
                            <span
                              key={idx}
                              className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 border border-emerald-200"
                            >
                              {it.quantity} {it.unit} {it.name} (₹{it.estimated_price})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {undoBannerTxId && (
                        <button
                          onClick={() => handleUndo(undoBannerTxId)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Undo Entry
                        </button>
                      )}
                      {lastResult.upiLink && (
                        <button
                          onClick={() =>
                            setWhatsAppModal({
                              isOpen: true,
                              customerName: lastResult.parsed.customer_name || "Customer",
                              customerPhone: lastResult.customerPhone || null,
                              amountInr: lastResult.parsed.amount || 0,
                              receiptText:
                                lastResult.parsed.whatsapp_receipt_text ||
                                lastResult.parsed.assistant_reply_hinglish,
                              upiLink: lastResult.upiLink!,
                              whatsappUrl: lastResult.whatsappUrl || null,
                              verificationUrl: lastResult.verificationUrl || null,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Send WhatsApp + UPI QR
                        </button>
                      )}
                      {lastResult.verificationUrl && (
                        <a
                          href={lastResult.verificationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verify Link
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3 & 4. Customer Udhaar Ledger (Left) + Live Kirana Inventory (Right) */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Customer Udhaar Ledger */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {activeLang.labels.customerLedger}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search customer..."
                    className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  onClick={() => setShowImportContacts(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Contacts
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredCustomers.map((c) => {
                const balanceInr = Math.round(c.cachedBalancePaise / 100);
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCustomerId(c.id)}
                    className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 p-3.5 hover:border-emerald-400 hover:bg-emerald-50/30 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900">{c.name}</p>
                          {c.riskProfile && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                c.riskProfile.level === "HIGH"
                                  ? "bg-rose-100 text-rose-800"
                                  : c.riskProfile.level === "WATCH"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {c.riskProfile.badgeText}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">+91 {c.phone}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p
                          className={`text-base font-extrabold ${
                            balanceInr > 0 ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          ₹{fmtNum(balanceInr)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {balanceInr > 0 ? "Pending" : "Settled"}
                        </p>
                      </div>
                      {balanceInr > 0 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openWhatsAppForCustomer({
                              name: c.name,
                              phone: c.phone,
                              balanceInr,
                            });
                          }}
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          Nudge
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Kirana Inventory Tracker */}
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  {activeLang.labels.inventoryTracker}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAddInventory(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Item
                </button>
                <button
                  onClick={() => setShowReorderModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Truck className="h-3.5 w-3.5 text-emerald-400" />
                  Reorder
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {data?.inventory.map((item) => {
                const isLow = item.stockQty <= item.lowStockThreshold;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between rounded-2xl border p-3 ${
                      isLow
                        ? "border-rose-200 bg-rose-50/70"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{item.name}</p>
                        {isLow && (
                          <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Low Stock
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        ₹{fmtNum(Math.round(item.pricePerUnitPaise / 100))} / {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleAdjustStock(item.id, -1)}
                        className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                        title="Decrease stock by 1"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <p
                        className={`min-w-[64px] text-center text-sm font-extrabold ${
                          isLow ? "text-rose-700" : "text-slate-900"
                        }`}
                      >
                        {fmtNum(item.stockQty)} {item.unit}
                      </p>
                      <button
                        onClick={() => handleAdjustStock(item.id, 1)}
                        className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                        title="Increase stock by 1"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Modals & Drawers */}
      {data && (
        <WhatsAppUpiModal
          isOpen={whatsAppModal.isOpen}
          onClose={() => setWhatsAppModal((prev) => ({ ...prev, isOpen: false }))}
          customerName={whatsAppModal.customerName}
          customerPhone={whatsAppModal.customerPhone}
          amountInr={whatsAppModal.amountInr}
          receiptText={whatsAppModal.receiptText}
          upiLink={whatsAppModal.upiLink}
          whatsappUrl={whatsAppModal.whatsappUrl}
          verificationUrl={whatsAppModal.verificationUrl}
          shopName={data.merchant.shopName}
          upiVpa={data.merchant.upiVpa}
        />
      )}

      {data && (
        <WholesalerReorderModal
          isOpen={showReorderModal}
          onClose={() => setShowReorderModal(false)}
          shopName={data.merchant.shopName}
          distributorName={data.merchant.distributorName}
          distributorPhone={data.merchant.distributorPhone}
          inventory={data.inventory}
        />
      )}

      <PhotoToKhataModal
        isOpen={showPhotoToKhata}
        onClose={() => setShowPhotoToKhata(false)}
        onCommitted={fetchDashboard}
      />

      <MunimBriefingModal
        isOpen={showMunimBriefing}
        onClose={() => setShowMunimBriefing(false)}
        langCode={lang}
        useNativeDigits={useNativeDigits}
      />

      <AddInventoryModal
        isOpen={showAddInventory}
        onClose={() => setShowAddInventory(false)}
        onAdded={fetchDashboard}
      />

      <CustomerPassbookDrawer
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
        onUndoTransaction={handleUndo}
        onOpenWhatsApp={(cust) => openWhatsAppForCustomer(cust)}
      />

      <InvestorTelemetryDrawer
        isOpen={showTelemetry}
        onClose={() => setShowTelemetry(false)}
        refreshTrigger={telemetryRefresh}
      />

      <WisprFlowModal
        isOpen={showWisprModal}
        onClose={() => setShowWisprModal(false)}
      />

      <ImportContactsModal
        isOpen={showImportContacts}
        onClose={() => setShowImportContacts(false)}
        onImported={fetchDashboard}
      />
    </div>
  );
}
