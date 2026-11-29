import { NextRequest, NextResponse } from "next/server";
import { getIndicLanguage } from "@/lib/indicLanguages";

/**
 * Neural TTS Proxy for all 22+ Indian languages (including Odia od-IN, Bengali, Tamil, etc.)
 * - Uses Sarvam AI Bulbul TTS if SARVAM_API_KEY is configured (native regional voices!).
 * - Falls back to OpenAI TTS if OPENAI_API_KEY is configured.
 * - Otherwise returns { fallback: true } so the client plays via OS voice or phonetic voice fallback.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text = String(body.text || "").trim();
    const langCode = String(body.langCode || "hinglish");
    const lang = getIndicLanguage(langCode);

    if (!text) {
      return NextResponse.json({ error: "Text required" }, { status: 400 });
    }

    const sarvamKey = process.env.SARVAM_API_KEY?.trim();
    if (sarvamKey && lang.sarvamCode) {
      try {
        const res = await fetch("https://api.sarvam.ai/text-to-speech", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": sarvamKey,
          },
          body: JSON.stringify({
            inputs: [text],
            target_language_code: lang.sarvamCode,
            speaker: "meera",
            model: "bulbul:v1",
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const audioBase64 = data?.audios?.[0];
          if (audioBase64) {
            return NextResponse.json({
              audioBase64,
              mimeType: "audio/wav",
              provider: `sarvam-bulbul (${lang.sarvamCode})`,
            });
          }
        }
      } catch {
        // Fall through cleanly
      }
    }

    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "tts-1",
            voice: "alloy",
            input: text,
          }),
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          return NextResponse.json({
            audioBase64: buf.toString("base64"),
            mimeType: "audio/mpeg",
            provider: "openai-tts-1",
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    return NextResponse.json({ fallback: true });
  } catch (error) {
    console.error("TTS route error:", error);
    return NextResponse.json({ fallback: true });
  }
}
