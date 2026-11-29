export type VoiceIntent =
  | "ADD_CREDIT"
  | "RECORD_PAYMENT"
  | "CASH_SALE"
  | "RESTOCK_INVENTORY"
  | "QUERY_BALANCE"
  | "QUERY_LOW_STOCK"
  | "WHOLESALER_REORDER"
  | "EOD_SUMMARY"
  | "UNDO_LAST"
  | "UNKNOWN";

export type InputSource =
  | "WISPR_FLOW"
  | "MIC_AUDIO"
  | "WEB_SPEECH"
  | "DEMO_CHIP";

export type RiskLevel = "LOW" | "WATCH" | "HIGH";

export interface CustomerRiskProfile {
  level: RiskLevel;
  daysSinceLastTx: number;
  score: number; // 0-100 creditworthiness
  badgeText: string;
  warningText: string | null;
}

export interface ParsedLineItem {
  name: string;
  inventoryItemId?: string | null;
  quantity: number;
  unit: string;
  estimated_price: number;
}

export interface ParsedVoicePayload {
  intent: VoiceIntent;
  customer_name: string | null;
  customer_id?: string | null;
  amount: number | null;
  items: ParsedLineItem[];
  assistant_reply_hinglish: string;
  assistant_reply_phonetic?: string | null;
  whatsapp_receipt_text: string | null;
  confidence: number;
  ambiguity_reason?: string | null;
  risk_warning?: string | null;
}

export interface CustomerCandidate {
  id: string;
  name: string;
  phone: string;
  cachedBalancePaise: number;
  score: number;
}

export interface VoiceProcessResponse {
  status: "AUTO_COMMITTED" | "NEEDS_CONFIRMATION" | "QUERY_RESULT" | "REJECTED";
  voiceLogId: string;
  transactionId?: string;
  verificationUrl?: string | null;
  parsed: ParsedVoicePayload;
  customerCandidates?: CustomerCandidate[];
  upiLink?: string | null;
  whatsappUrl?: string | null;
  customerPhone?: string | null;
  queryData?: {
    customers?: Array<{ name: string; balanceInr: number; phone: string }>;
    lowStockItems?: Array<{ name: string; stockQty: number; unit: string }>;
    openModal?: "WHOLESALER_REORDER" | "EOD_BRIEFING";
  };
  telemetry: {
    provider: string;
    latencyMs: number;
    estimatedCostInr: number;
    confidence: number;
  };
}
