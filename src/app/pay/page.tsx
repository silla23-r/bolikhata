import type { Metadata } from "next";
import { PayPageClient } from "@/components/PayPageClient";

type SearchParams = Promise<{
  pa?: string;
  pn?: string;
  am?: string;
  cust?: string;
}>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const pa = sp.pa || "guptakirana@okaxis";
  const pn = sp.pn || "Gupta Kirana & General Store";
  const am = Math.max(1, Math.round(Number(sp.am || 1)));
  const cust = sp.cust || "Customer";

  const qrImagePath = `/api/qr?${new URLSearchParams({
    pa,
    pn,
    am: String(am),
    cust,
  }).toString()}`;

  return {
    title: `Pay ₹${am} to ${pn} | BoliKhata QR`,
    description: `Namaste ${cust}, scan this UPI QR or tap to pay ₹${am} to ${pn} via GPay, PhonePe, or Paytm.`,
    openGraph: {
      title: `Pay ₹${am} to ${pn}`,
      description: `Scan UPI QR for ${cust} (₹${am})`,
      images: [
        {
          url: qrImagePath,
          width: 512,
          height: 512,
          alt: `UPI QR Code for ₹${am}`,
        },
      ],
    },
  };
}

export default function PayPage() {
  return <PayPageClient />;
}
