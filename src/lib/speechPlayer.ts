"use client";

import { getIndicLanguage } from "./indicLanguages";

export interface SpeakResult {
  engine: "native" | "neural" | "phonetic" | "silent";
  voiceName?: string;
}

function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

function findMatchingOsVoice(bcp47: string): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;

  const targetLower = bcp47.toLowerCase();
  const baseLang = targetLower.split("-")[0];

  // Exact match (e.g. or-IN, hi-IN, ta-IN)
  const exact = voices.find((v) => v.lang.toLowerCase() === targetLower);
  if (exact) return exact;

  // Base language match (e.g. or, bn, ta)
  const base = voices.find((v) => v.lang.toLowerCase().split("-")[0] === baseLang);
  if (base) return base;

  return null;
}

function findFallbackVoice(): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === "hi-in") ||
    voices.find((v) => v.lang.toLowerCase() === "en-in") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    voices[0]
  );
}

let activeAudio: HTMLAudioElement | null = null;

export function stopAllSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
}

/**
 * Speaks in ANY of the 24 Indian languages:
 * 1. If the browser/OS has a native voice for that language (e.g. or-IN on Android/Chrome), speaks native script directly.
 * 2. Otherwise checks /api/tts (Sarvam Bulbul / OpenAI TTS if configured).
 * 3. Otherwise speaks the authentic phonetic words in that Indian language via hi-IN/en-IN voice so it NEVER goes silent on Windows/Mac!
 */
export async function speakIndic(params: {
  nativeText: string;
  phoneticText?: string | null;
  langCode: string;
  enabled?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<SpeakResult> {
  const { nativeText, phoneticText, langCode, enabled = true, onStart, onEnd } = params;
  if (!enabled || typeof window === "undefined") {
    return { engine: "silent" };
  }

  stopAllSpeech();
  const lang = getIndicLanguage(langCode);
  const osVoice = findMatchingOsVoice(lang.bcp47);

  // 1. Native OS Voice installed (e.g. Android/Edge Indic voice pack)
  if (osVoice && "speechSynthesis" in window) {
    const utter = new SpeechSynthesisUtterance(nativeText);
    utter.voice = osVoice;
    utter.lang = osVoice.lang;
    utter.rate = 0.98;
    utter.onstart = () => onStart?.();
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
    return { engine: "native", voiceName: osVoice.name };
  }

  // 2. Try Server Neural TTS (/api/tts - Sarvam Bulbul or OpenAI if API key present)
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: nativeText, langCode }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
        activeAudio = audio;
        audio.onplay = () => onStart?.();
        audio.onended = () => {
          activeAudio = null;
          onEnd?.();
        };
        audio.onerror = () => {
          activeAudio = null;
          onEnd?.();
        };
        await audio.play();
        return { engine: "neural", voiceName: data.provider };
      }
    }
  } catch {
    // Fall through to phonetic browser speech
  }

  // 3. Phonetic Pronunciation via installed hi-IN / en-IN voice (guaranteed audible on every OS!)
  if ("speechSynthesis" in window) {
    const fallbackVoice = findFallbackVoice();
    const spokenText = (phoneticText || nativeText).replace(/₹/g, " ");
    const utter = new SpeechSynthesisUtterance(spokenText);
    if (fallbackVoice) {
      utter.voice = fallbackVoice;
      utter.lang = fallbackVoice.lang;
    } else {
      utter.lang = "en-IN";
    }
    utter.rate = 0.96;
    utter.onstart = () => onStart?.();
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
    return {
      engine: "phonetic",
      voiceName: fallbackVoice?.name || "System Voice",
    };
  }

  return { engine: "silent" };
}
