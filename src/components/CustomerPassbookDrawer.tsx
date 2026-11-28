"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, MessageCircle, RotateCcw, X } from "lucide-react";

interface PassbookTx {
  id: string;
  type: string;
  amountPaise: number;
  rawTranscript: string;
  isReversed: boolean;
  verificationStatus?: string;
  createdAt: string;
  items: Array<{
    id: string;
    itemNameSnapshot: string;
    quantity: number;
    unit: string;
    lineTotalPaise: number;
  }>;
}

interface CustomerDetail {
  id: string;
  name: string;
  phone: string;
  cachedBalancePaise: number;
  transactions: PassbookTx[];
}

export function CustomerPassbookDrawer({
  customerId,
  onClose,
  onUndoTransaction,
  onOpenWhatsApp,
}: {
  customerId: string | null;
  onClose: () => void;
  onUndoTransaction: (txId: string) => Promise<void>;
  onOpenWhatsApp: (customer: { name: string; phone: string; balanceInr: number }) => void;
}) {
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);

  useEffect(() => {
    if (!customerId) {
      setCustomer(null);
      return;
    }
    fetch(`/api/customers/${customerId}`)
      .then((r) => r.json())
      .then((d) => setCustomer(d.customer))
      .catch(console.error);
  }, [customerId]);

  if (!customerId) return null;

  const balanceInr = customer ? Math.round(customer.cachedBalancePaise / 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
      <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {customer ? customer.name : "Loading..."}
            </h2>
            <p className="text-xs text-slate-500">
              {customer ? `+91 ${customer.phone}` : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {customer && (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between rounded-2xl bg-emerald-50 p-4 border border-emerald-200">
              <div>
                <p className="text-xs font-medium text-emerald-800">Net Pending Udhaar</p>
                <p className="text-3xl font-extrabold text-emerald-900">₹{balanceInr}</p>
              </div>
              {balanceInr > 0 && (
                <button
                  onClick={() =>
                    onOpenWhatsApp({
                      name: customer.name,
                      phone: customer.phone,
                      balanceInr,
                    })
                  }
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Remind + UPI QR
                </button>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold text-slate-800">
                Itemized Audit Passbook ({customer.transactions.length})
              </h3>
              <div className="space-y-2.5">
                {customer.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className={`rounded-xl border p-3.5 ${
                      tx.isReversed
                        ? "border-slate-200 bg-slate-50 opacity-60"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            tx.type === "ADD_CREDIT"
                              ? "bg-rose-100 text-rose-700"
                              : tx.type === "RECORD_PAYMENT"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {tx.type}
                        </span>
                        {tx.type === "ADD_CREDIT" && tx.verificationStatus && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              tx.verificationStatus === "CONFIRMED"
                                ? "bg-emerald-100 text-emerald-800"
                                : tx.verificationStatus === "DISPUTED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {tx.verificationStatus === "CONFIRMED"
                              ? "✓ Verified"
                              : tx.verificationStatus === "DISPUTED"
                              ? "⚠ Disputed"
                              : "⏳ Unverified"}
                          </span>
                        )}
                      </div>
                      <span className="text-sm font-bold text-slate-900">
                        {tx.type === "RECORD_PAYMENT" ? "-" : "+"}₹
                        {Math.round(tx.amountPaise / 100)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 italic">
                      &ldquo;{tx.rawTranscript}&rdquo;
                    </p>
                    {tx.items.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tx.items.map((it) => (
                          <span
                            key={it.id}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            {it.quantity} {it.unit} {it.itemNameSnapshot}
                          </span>
                        ))}
                      </div>
                    )}
                    {!tx.isReversed && tx.type !== "REVERSAL" && (
                      <div className="mt-2 flex items-center justify-between">
                        {tx.type === "ADD_CREDIT" ? (
                          <a
                            href={`/verify/${tx.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                          >
                            Customer Verify Link
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span />
                        )}
                        <button
                          onClick={async () => {
                            await onUndoTransaction(tx.id);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-600"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reverse Entry
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
