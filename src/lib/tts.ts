// Text-to-speech using the browser's built-in voice (speechSynthesis). No data leaves the device.
// Every instruction on the patient screens can be read aloud with this.
// Note: iPads only allow speech that starts from a tap, so we always call speak() from a button press.
"use client";

/** Picks a clear English voice if the device has one (otherwise the browser default is used). */
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  // Prefer higher-quality voices when available ("Enhanced"/"Premium" on Apple, "Google" on Chrome).
  return (
    english.find((v) => /enhanced|premium|natural/i.test(v.name)) ??
    english.find((v) => /samantha|google us english/i.test(v.name)) ??
    english[0]
  );
}

/** Speaks the text slowly and clearly. Resolves when finished (or immediately if TTS isn't available). */
export function speak(text: string, rate = 0.85): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel(); // stop anything already speaking
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.lang = "en-US";
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
