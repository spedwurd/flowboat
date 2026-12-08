// Records a family member saying the word (e.g. "It's me, Ethan!") using the browser's MediaRecorder.
// The recording becomes the strongest hint (cue level 5) in practice.
//
// Format note: Chrome records audio/webm, while iPad/iPhone Safari records audio/mp4. We save the
// format with the recording so it can be played back correctly.
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { removeVoiceCue, saveVoiceCue } from "@/app/family/actions";
import { Icon } from "@/components/Icon";

const MAX_SECONDS = 10;

/** Picks a recording format this browser supports. */
function pickMimeType(): string | undefined {
  const options = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];
  return options.find((type) => MediaRecorder.isTypeSupported(type));
}

interface Props {
  itemId: string;
  patientId: string;
  word: string;
  isPerson: boolean;
  existingUrl?: string;
}

export function VoiceRecorder({ itemId, patientId, word, isPerson, existingUrl }: Props) {
  const [state, setState] = useState<"idle" | "recording" | "recorded" | "saving">("idle");
  const [recording, setRecording] = useState<{ blob: Blob; url: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Free the preview audio when it's replaced or the card goes away.
  useEffect(() => () => {
    if (recording) URL.revokeObjectURL(recording.url);
  }, [recording]);

  async function start() {
    setMessage(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
      setMessage("This browser can't record audio. Try Safari or Chrome.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop()); // turn the microphone off
        const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
        const blob = new Blob(chunks, { type });
        setRecording({ blob, url: URL.createObjectURL(blob) });
        setState("recorded");
      };
      recorderRef.current = recorder;
      recorder.start();
      setState("recording");
      stopTimer.current = setTimeout(stop, MAX_SECONDS * 1000); // keep hints short
    } catch {
      setMessage("Please allow microphone access to record a voice hint.");
    }
  }

  function stop() {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  async function save() {
    if (!recording) return;
    setState("saving");
    const type = recording.blob.type;
    const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
    const path = `${patientId}/${itemId}-${Date.now()}.${extension}`;

    const { error } = await createClient().storage.from("voice-cues").upload(path, recording.blob, { contentType: type });
    if (error) {
      setMessage("Upload failed. Please try again.");
      setState("recorded");
      return;
    }
    const result = await saveVoiceCue(itemId, path, type);
    setMessage(result.error ?? "Saved! This hint will play during practice.");
    setRecording(null);
    setState("idle");
  }

  const suggestion = isPerson ? `“It's me, ${word}!”` : `“${word}”`;

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-soft p-3">
      <p className="flex items-center gap-2 text-base font-semibold">
        <Icon name="mic" className="size-5" /> Voice hint
        <span className="font-normal text-muted">— say {suggestion} clearly</span>
      </p>

      {existingUrl && state === "idle" && (
        <div className="flex flex-wrap items-center gap-3">
          <audio controls src={existingUrl} className="h-11 max-w-full" />
          <button
            type="button"
            onClick={async () => {
              if (!confirm("Remove this recording?")) return;
              await removeVoiceCue(itemId);
            }}
            className="min-h-11 text-base text-caution hover:underline"
          >
            Remove
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {state === "idle" && (
          <button
            type="button"
            onClick={start}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-white px-4 text-lg font-semibold text-primary ring-1 ring-line hover:bg-cream"
          >
            <Icon name="mic" className="size-5" /> {existingUrl ? "Record again" : "Record"}
          </button>
        )}
        {state === "recording" && (
          <button
            type="button"
            onClick={stop}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 text-lg font-bold text-white"
          >
            <Icon name="stop" className="size-5" /> Stop recording
          </button>
        )}
        {(state === "recorded" || state === "saving") && recording && (
          <>
            <audio controls src={recording.url} className="h-11 max-w-full" />
            <button
              type="button"
              onClick={save}
              disabled={state === "saving"}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-calm px-4 text-lg font-bold text-white disabled:opacity-60"
            >
              <Icon name="check" className="size-5" /> {state === "saving" ? "Saving…" : "Use this"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRecording(null);
                setState("idle");
              }}
              disabled={state === "saving"}
              className="min-h-12 px-2 text-base text-muted hover:underline"
            >
              Try again
            </button>
          </>
        )}
      </div>
      {state === "recording" && <p className="text-base text-muted">Recording… (stops by itself after {MAX_SECONDS} seconds)</p>}
      {message && <p role="status" className="text-base">{message}</p>}
    </div>
  );
}
