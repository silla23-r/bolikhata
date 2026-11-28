"use client";

import React, { useEffect, useState } from "react";
import { Check, Contact, Upload, UserPlus, X } from "lucide-react";

interface ParsedContact {
  name: string;
  phone: string;
  selected: boolean;
}

function parseVcfContacts(vcfText: string): ParsedContact[] {
  const cards = vcfText.split(/BEGIN:VCARD/i).slice(1);
  const results: ParsedContact[] = [];

  for (const card of cards) {
    const fnMatch = card.match(/^FN[^:]*:(.+)$/im);
    const telMatch = card.match(/^TEL[^:]*:(.+)$/im);
    const name = fnMatch ? fnMatch[1].trim() : "";
    const phone = telMatch ? telMatch[1].trim() : "";
    if (name) {
      results.push({ name, phone: phone || "9800000000", selected: true });
    }
  }
  return results;
}

export function ImportContactsModal({
  isOpen,
  onClose,
  onImported,
}: {
  isOpen: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}) {
  const [supportsContactPicker, setSupportsContactPicker] = useState(false);
  const [previewContacts, setPreviewContacts] = useState<ParsedContact[]>([]);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "contacts" in navigator && "ContactsManager" in window) {
      setSupportsContactPicker(true);
    }
  }, []);

  if (!isOpen) return null;

  // 1. Native Mobile Browser Contact Picker API (Android Chrome)
  const handleNativeContactPicker = async () => {
    setStatusMsg(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nav = navigator as any;
      const picked = await nav.contacts.select(["name", "tel"], { multiple: true });
      if (!Array.isArray(picked) || picked.length === 0) return;

      const mapped: ParsedContact[] = picked.map(
        (c: { name?: string[]; tel?: string[] }) => ({
          name: c.name?.[0] || "Unknown",
          phone: c.tel?.[0] || "9800000000",
          selected: true,
        })
      );
      setPreviewContacts(mapped);
    } catch {
      setStatusMsg("Contact Picker was canceled or unavailable on this browser. Try .vcf upload or Quick Add below.");
    }
  };

  // 2. Universal .vcf (vCard) Upload
  const handleVcfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseVcfContacts(text);
    if (parsed.length === 0) {
      setStatusMsg("No valid contacts found in that .vcf file.");
      return;
    }
    setPreviewContacts(parsed);
  };

  // Save selected preview contacts to DB
  const handleSaveSelected = async () => {
    const selected = previewContacts.filter((c) => c.selected);
    if (selected.length === 0) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/customers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts: selected }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(
          `Imported ${data.importedCount} contact(s) (${data.skippedCount} duplicate/skipped). Voice parser now recognizes them!`
        );
        setPreviewContacts([]);
        await onImported();
      } else {
        setStatusMsg(data.error || "Import failed");
      }
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Quick Add Single Contact
  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/customers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: [{ name: quickName.trim(), phone: quickPhone.trim() || "9800000000" }],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuickName("");
        setQuickPhone("");
        setStatusMsg(
          data.importedCount > 0
            ? "Contact added! You can now speak their name in voice commands."
            : "This contact already exists in your ledger."
        );
        await onImported();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Contact className="h-5 w-5 text-emerald-600" />
            <h3 className="text-lg font-bold text-slate-900">
              Import Contacts to BoliKhata
            </h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Option 1: Phone Contact Picker API */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  1. Pick from Phone Contact List
                </p>
                <p className="text-xs text-slate-600">
                  {supportsContactPicker
                    ? "Supported on this device! Tap to select contacts."
                    : "Works on Android Chrome. On desktop, use .vcf upload or Quick Add below."}
                </p>
              </div>
              <button
                onClick={handleNativeContactPicker}
                disabled={!supportsContactPicker}
                className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                Open Contacts
              </button>
            </div>
          </div>

          {/* Option 2: Upload .vcf file */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-bold text-slate-900">
              2. Import vCard (.vcf) Contacts File
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Export contacts from Google Contacts, Android, or iPhone as a `.vcf` file.
            </p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-4 w-4 text-emerald-600" />
              Choose .vcf File
              <input
                type="file"
                accept=".vcf,text/vcard"
                onChange={handleVcfUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Preview List if contacts were picked/uploaded */}
          {previewContacts.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-800">
                  Preview ({previewContacts.filter((c) => c.selected).length} selected)
                </p>
                <button
                  onClick={handleSaveSelected}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  Import Selected
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {previewContacts.map((c, idx) => (
                  <label
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={c.selected}
                        onChange={() =>
                          setPreviewContacts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: !item.selected } : item
                            )
                          )
                        }
                      />
                      <span className="font-semibold text-slate-900">{c.name}</span>
                    </div>
                    <span className="text-slate-500">{c.phone}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Option 3: Quick Add Single Contact */}
          <form
            onSubmit={handleQuickAdd}
            className="rounded-xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-emerald-600" />
              <p className="text-sm font-bold text-slate-900">3. Quick Add Contact</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Name (e.g. Rohan Kumar)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="tel"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="Phone (e.g. 9876543210)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Add Contact to Ledger
            </button>
          </form>

          {statusMsg && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-900">
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
