// The naming drill: the heart of Familiar.
//
// For each picture, the person tries to say the word. If it doesn't come, "Help me" gives the next,
// slightly stronger hint (see src/lib/cues.ts for the 5 levels). "I said it!" records success at the
// current level. "Next picture" is always there, so there are no dead ends, no timers and no failure screens.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { buildCue, nextCueLevel, successMessage, MAX_CUE_LEVEL, type Cue, type CueLevel, type ItemKind } from "@/lib/cues";
import { speak, stopSpeaking } from "@/lib/tts";
import { recordAttempt } from "@/app/practice/actions";
import { Icon } from "@/components/Icon";
import { BigButton } from "./BigButton";
import { SpeakButton } from "./SpeakButton";

export interface DrillItem {
  id: string;
  kind: ItemKind;
  word: string;
  meaningCue: string | null;
  photoUrl: string;
  voiceUrl: string | null;
}

type Phase = "asking" | "success" | "done";

export function NamingDrill({ items }: { items: DrillItem[] }) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID());
  const [index, setIndex] = useState(0);
  const [level, setLevel] = useState<CueLevel>(1);
  const [phase, setPhase] = useState<Phase>("asking");

  const item = items[Math.min(index, items.length - 1)];
  const cueFor = (cueLevel: CueLevel): Cue =>
    buildCue(
      { kind: item.kind, word: item.word, meaningCue: item.meaningCue, hasVoiceCue: Boolean(item.voiceUrl) },
      cueLevel,
    );
  const cue = cueFor(level);

  /** Level 5: play the family's recording, or fall back to the computer voice. */
  function playModel() {
    if (item.voiceUrl) {
      const audio = new Audio(item.voiceUrl);
      audio.play().catch(() => speak(item.word));
    } else {
      speak(item.word);
    }
  }

  function playCue(c: Cue) {
    if (c.level === MAX_CUE_LEVEL) playModel();
    else speak(c.speak);
  }

  /** "Help me": move one step up the cue hierarchy and play the new hint. */
  function helpMe() {
    if (level === MAX_CUE_LEVEL) {
      playModel(); // already at the most help: hear the word again
      return;
    }
    const next = nextCueLevel(level);
    setLevel(next);
    playCue(cueFor(next));
  }

  /** "I said it!": save which cue level led to success, then celebrate. */
  function gotIt() {
    void recordAttempt({ itemId: item.id, sessionId, cueLevel: level, result: "correct" });
    setPhase("success");
    speak(`${successMessage(level)} ${item.word}.`);
  }

  /** "Next picture". If they move on without saying it, we save "not yet" so the word comes back soon. */
  function nextPicture() {
    if (phase === "asking") {
      void recordAttempt({ itemId: item.id, sessionId, cueLevel: level, result: "not_yet" });
    }
    stopSpeaking();
    if (index + 1 >= items.length) {
      setPhase("done");
      speak("All done for today. Great practice!");
      return;
    }
    setIndex(index + 1);
    setLevel(1);
    setPhase("asking");
  }

  function practiceAgain() {
    router.refresh(); // loads a fresh set of pictures from the server
    setSessionId(crypto.randomUUID());
    setIndex(0);
    setLevel(1);
    setPhase("asking");
  }

  if (phase === "done") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
        <Icon name="star" className="size-24 text-calm" />
        <p className="text-5xl font-bold">All done for today!</p>
        <p className="text-3xl text-muted">You practiced {items.length} pictures. Great work.</p>
        <SpeakButton text={`All done for today! You practiced ${items.length} pictures. Great work.`} />
        <div className="w-full max-w-md">
          <BigButton icon="play" label="Practice again" onClick={practiceAgain} />
        </div>
      </div>
    );
  }

  if (phase === "success") {
    const message = successMessage(level);
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <img src={item.photoUrl} alt="Practice photo" className="max-h-[35dvh] rounded-3xl bg-white object-contain ring-1 ring-line" />
        <div className="flex items-center gap-3 text-calm">
          <Icon name="star" className="size-12" />
          <p className="text-5xl font-bold">{item.word}</p>
        </div>
        <p className="text-3xl">{message}</p>
        <SpeakButton text={`${message} ${item.word}.`} />
        <div className="mt-auto w-full">
          <BigButton icon="next" label="Next picture" onClick={nextPicture} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="text-lg text-muted">
        Picture {index + 1} of {items.length}
      </p>

      <img
        src={item.photoUrl}
        alt="Practice photo"
        className="max-h-[42dvh] w-full rounded-3xl bg-white object-contain ring-1 ring-line"
      />

      {/* The current hint. Every hint can be heard, not just read. */}
      <div className="flex min-h-28 items-center gap-4 rounded-3xl bg-white p-5 ring-1 ring-line" aria-live="polite">
        <div className="flex-1">
          <p className="text-3xl font-bold">{cue.text}</p>
          {cue.written && <p className="mt-2 break-all text-4xl font-bold tracking-[0.3em] text-primary sm:text-5xl">{cue.written}</p>}
          {cue.fullWord && (
            <>
              <p className="mt-2 break-words text-4xl font-bold text-primary sm:text-5xl">{cue.fullWord}</p>
              <p className="mt-2 text-2xl text-muted">Your turn! Say it with me.</p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => playCue(cue)}
          className="flex min-h-16 shrink-0 items-center gap-3 rounded-2xl bg-soft px-5 text-xl font-bold text-primary ring-2 ring-line"
        >
          <Icon name="speaker" className="size-8" /> Hear it
        </button>
      </div>

      <div className="mt-auto grid gap-3 sm:grid-cols-2">
        <BigButton variant="calm" icon="check" label="I said it!" onClick={gotIt} />
        <BigButton
          variant="primary"
          icon={level === MAX_CUE_LEVEL ? "speaker" : "hint"}
          label={level === MAX_CUE_LEVEL ? "Hear it again" : "Help me"}
          onClick={helpMe}
        />
      </div>
      <BigButton variant="soft" icon="next" label="Next picture" onClick={nextPicture} className="min-h-16 text-xl sm:text-2xl" />
    </div>
  );
}
