"use client";

import React, { useEffect, useState } from "react";
import { Activity, Cpu, Database, TrendingUp, X } from "lucide-react";

interface InvestorLog {
  id: string;
  inputSource: string;
  rawTranscript: string;
  confidence: number;
  resolutionStatus: string;
  latencyMs: number;
  estimatedCostInr: number;
  createdAt: string;
}

interface InvestorMetrics {
  summary: {
    totalLogs: number;
    autoCommitted: number;
    userConfirmed: number;
    userEdited: number;
    undone: number;
    rejected: number;
    avgLatencyMs: number;
    avgCostInr: number;
    projectedMonthlyCostInr: number;
    saasArpuInr: number;
    grossMarginPct: number;
  };
  logs: InvestorLog[];
}

export function InvestorTelemetryDrawer({
  isOpen,
  onClose,
  refreshTrigger,
}: {
  isOpen: boolean;
  onClose: () => void;
  refreshTrigger: number;
}) {
  const [data, setData] = useState<InvestorMetrics | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/metrics/investor")
      .then((r) => r.json())
      .then(setData)
      .catch(console.error);
  }, [isOpen, refreshTrigger]);

  if (!isOpen) return null;

  const s = data?.summary;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl border-l border-slate-200 p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <Activity className="h-3.5 w-3.5" />
              Investor Telemetry & Data Moat
            </span>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Unit Economics & Correction Flywheel
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {s ? (
          <div className="mt-5 space-y-6">
            {/* Unit Economics Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Cpu className="h-4 w-4 text-emerald-600" />
                  Avg Parse Latency
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900">{s.avgLatencyMs} ms</p>
                <p className="text-xs text-slate-500">Hybrid LLM + Local Fast-Path</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                  Gross Margin @ ₹{s.saasArpuInr}/mo
                </div>
                <p className="mt-1 text-2xl font-bold text-emerald-700">{s.grossMarginPct}%</p>
                <p className="text-xs text-slate-500">
                  AI cost ~₹{s.projectedMonthlyCostInr}/store/mo (1,800 tx)
                </p>
              </div>
            </div>

            {/* Risk Mitigation Breakdown */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <h3 className="text-sm font-bold text-emerald-900">
                Accuracy & Noise Mitigation Breakdown
              </h3>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <p className="text-lg font-bold text-emerald-700">{s.autoCommitted}</p>
                  <p className="text-[11px] text-slate-600">Auto-Saved</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <p className="text-lg font-bold text-amber-600">
                    {s.userConfirmed + s.userEdited}
                  </p>
                  <p className="text-[11px] text-slate-600">1-Tap Verified</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <p className="text-lg font-bold text-sky-600">{s.undone}</p>
                  <p className="text-[11px] text-slate-600">Safely Undone</p>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <p className="text-lg font-bold text-rose-600">{s.rejected}</p>
                  <p className="text-[11px] text-slate-600">Noise Blocked</p>
                </div>
              </div>
            </div>

            {/* Active-Learning Flywheel Table */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Database className="h-4 w-4 text-emerald-600" />
                  Proprietary Fine-Tuning Dataset Flywheel
                </h3>
                <span className="text-xs text-slate-500">{data.logs.length} recent events</span>
              </div>
              <div className="space-y-2">
                {data.logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {log.inputSource} • {Math.round(log.confidence * 100)}% conf •{" "}
                        {log.latencyMs}ms
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          log.resolutionStatus === "AUTO_COMMITTED"
                            ? "bg-emerald-100 text-emerald-800"
                            : log.resolutionStatus === "USER_EDITED"
                            ? "bg-amber-100 text-amber-800"
                            : log.resolutionStatus === "REJECTED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {log.resolutionStatus}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">
                      &ldquo;{log.rawTranscript}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-6 text-sm text-slate-500">Loading telemetry...</p>
        )}
      </div>
    </div>
  );
}
