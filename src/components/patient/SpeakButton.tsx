// "Hear it" button: reads text aloud. Every instruction on the patient screens has one,
// so the person never has to rely on reading.
"use client";

import { speak } from "@/lib/tts";
import { Icon } from "@/components/Icon";

export function SpeakButton({ text, label = "Hear it" }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => speak(text)}
      className="flex min-h-16 shrink-0 items-center gap-3 rounded-2xl bg-white px-5 text-xl font-bold text-primary ring-2 ring-line hover:bg-soft"
    >
      <Icon name="speaker" className="size-8" />
      {label}
    </button>
  );
}
