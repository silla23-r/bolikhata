export function buildUpiLink(params: {
  upiVpa: string;
  shopName: string;
  amountInr: number;
  note?: string;
}): string {
  const { upiVpa, shopName, amountInr, note } = params;
  const query = new URLSearchParams({
    pa: upiVpa,
    pn: shopName,
    am: String(Math.max(1, Math.round(amountInr))),
    cu: "INR",
    tn: note || "BoliKhata Udhaar Payment",
  });
  return `upi://pay?${query.toString()}`;
}

export function buildPayPageUrl(params: {
  origin?: string;
  upiVpa: string;
  shopName: string;
  amountInr: number;
  customerName: string;
}): string {
  const { origin = "", upiVpa, shopName, amountInr, customerName } = params;
  const query = new URLSearchParams({
    pa: upiVpa,
    pn: shopName,
    am: String(Math.max(1, Math.round(amountInr))),
    cust: customerName,
  });
  return `${origin}/pay?${query.toString()}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  const formatted = digits.startsWith("91") ? digits : `91${digits}`;
  return `https://wa.me/${formatted}?text=${encodeURIComponent(text)}`;
}
