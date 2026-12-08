// The cueing hierarchy: how much help we give, from least to most.
//
//   Level 1  No cue       — just the photo: "What is this?"
//   Level 2  Meaning cue  — "Something you drink coffee from."
//   Level 3  First sound  — "It starts with 'mm'…"
//   Level 4  Written cue  — the first letters: "MU_"
//   Level 5  Model        — the family's voice recording (or the computer voice) says the word,
//                           then the person says it too.
//
// Speech therapists use this "least-to-most" approach so the person does as much of the
// word-finding work as they can, and we record which level finally helped.
// Everything in this file is a plain function (no React, no database) so it is easy to test.

export type CueLevel = 1 | 2 | 3 | 4 | 5;
export const FIRST_CUE_LEVEL: CueLevel = 1;
export const MAX_CUE_LEVEL: CueLevel = 5;

export type ItemKind = "object" | "person";

/** The parts of an item that the cues need. */
export interface CueItem {
  kind: ItemKind;
  word: string;
  meaningCue: string | null;
  hasVoiceCue: boolean;
}

/** Everything the practice screen needs to show and say for one cue level. */
export interface Cue {
  level: CueLevel;
  /** Short text shown on screen. */
  text: string;
  /** What the computer voice reads aloud (can differ from `text`, e.g. sounds like "mmm"). */
  speak: string;
  /** Level 4 only: the partly-hidden word, e.g. "MU_". */
  written?: string;
  /** Level 5 only: the full word, shown in large letters. */
  fullWord?: string;
  /** Level 5 only: play the family's recording instead of the computer voice. */
  playVoiceCue?: boolean;
}

export function questionFor(kind: ItemKind): string {
  return kind === "person" ? "Who is this?" : "What is this?";
}

/** The first word of a label ("hockey stick" -> "hockey"), letters only. */
function firstWord(word: string): string {
  return (word.trim().split(/\s+/)[0] ?? "").replace(/[^a-zA-Z]/g, "");
}

// ---------------------------------------------------------------------------
// Level 2: meaning cue
// ---------------------------------------------------------------------------

/**
 * Turns the stored meaning cue into a friendly sentence.
 * The AI writes full sentences for objects ("Something you drink from."), but families usually type a
 * short relationship for people ("your grandson"), which becomes "This is your grandson."
 */
export function meaningCueText(kind: ItemKind, meaningCue: string | null): string {
  const cue = meaningCue?.trim();
  if (!cue) {
    return kind === "person" ? "This is someone you know." : "Think about what you use it for.";
  }
  // Already a sentence? ("Something you drink from", "He loves hockey") Otherwise add "This is".
  const alreadySentence = /^(this|these|that|it|they|he|she|something|someone|an?|you)\b/i.test(cue);
  let sentence = alreadySentence ? cue : `This is ${cue}`;
  sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  if (!/[.!?]$/.test(sentence)) sentence += ".";
  return sentence;
}

// ---------------------------------------------------------------------------
// Level 3: first sound
// ---------------------------------------------------------------------------

// Each entry: [what we SHOW on screen, what the computer voice SAYS].
// They differ because text-to-speech reads "mm" as "millimeters", so it gets "mmm" instead.
// Two-letter combinations are checked first because "sh" is one sound, not "s" + "h".
const TWO_LETTER_SOUNDS: Record<string, [string, string]> = {
  sh: ["sh", "shh"],
  ch: ["ch", "chuh"],
  th: ["th", "thh"],
  ph: ["f", "fff"], // phone
  wh: ["w", "wuh"], // whistle
  kn: ["n", "nnn"], // knife: the k is silent
  wr: ["r", "rrr"], // wrench: the w is silent
  qu: ["kw", "kwuh"],
};

const ONE_LETTER_SOUNDS: Record<string, [string, string]> = {
  a: ["a", "ah"], b: ["b", "buh"], c: ["k", "kuh"], d: ["d", "duh"], e: ["e", "eh"],
  f: ["ff", "fff"], g: ["g", "guh"], h: ["h", "huh"], i: ["i", "ih"], j: ["j", "juh"],
  k: ["k", "kuh"], l: ["ll", "lll"], m: ["mm", "mmm"], n: ["nn", "nnn"], o: ["o", "oh"],
  p: ["p", "puh"], q: ["kw", "kwuh"], r: ["rr", "rrr"], s: ["ss", "sss"], t: ["t", "tuh"],
  u: ["u", "uh"], v: ["vv", "vvv"], w: ["w", "wuh"], x: ["ks", "ks"], y: ["y", "yuh"],
  z: ["zz", "zzz"],
};

/**
 * Finds the first sound of a word from its spelling. This is an approximation (English spelling is
 * messy!) but it handles the common cases: sh/ch/th, silent letters (knife, wrench) and soft c (city).
 */
export function firstSound(word: string): { show: string; say: string } {
  const w = firstWord(word).toLowerCase();
  if (!w) return { show: "", say: "" };

  const pair = TWO_LETTER_SOUNDS[w.slice(0, 2)];
  if (pair) return { show: pair[0], say: pair[1] };

  // Soft c: "city", "cereal", "cycle" start with an "s" sound.
  if (w[0] === "c" && /[eiy]/.test(w[1] ?? "")) return { show: "ss", say: "sss" };

  const single = ONE_LETTER_SOUNDS[w[0]];
  return single ? { show: single[0], say: single[1] } : { show: w[0], say: w[0] };
}

// ---------------------------------------------------------------------------
// Level 4: written cue
// ---------------------------------------------------------------------------

/**
 * Shows about the first half of the first word and hides the rest with underscores.
 *   "mug" -> "MU_"     "Ethan" -> "ETH__"     "hockey stick" -> "HOC___ _____"
 */
export function writtenCue(word: string): string {
  const words = word.trim().split(/\s+/);
  return words
    .map((w, index) => {
      if (index > 0) return "_".repeat(w.length);
      const reveal = Math.max(1, Math.ceil(w.length / 2));
      return w.slice(0, reveal).toUpperCase() + "_".repeat(w.length - reveal);
    })
    .join(" ");
}

// ---------------------------------------------------------------------------
// Putting it together
// ---------------------------------------------------------------------------

/** Builds the cue to show for one item at one level. */
export function buildCue(item: CueItem, level: CueLevel): Cue {
  switch (level) {
    case 1: {
      const text = questionFor(item.kind);
      return { level, text, speak: text };
    }
    case 2: {
      const text = meaningCueText(item.kind, item.meaningCue);
      return { level, text, speak: text };
    }
    case 3: {
      const sound = firstSound(item.word);
      return { level, text: `It starts with “${sound.show}”…`, speak: `It starts with… ${sound.say}` };
    }
    case 4: {
      const written = writtenCue(item.word);
      const letters = written.replace(/[_\s]/g, "").split("").join(", ");
      return { level, text: "Here are the first letters.", speak: `It starts with the letters ${letters}`, written };
    }
    case 5:
      return {
        level,
        text: "Listen, then say it with me.",
        speak: item.word,
        fullWord: item.word,
        playVoiceCue: item.hasVoiceCue,
      };
  }
}

/** The next level of help, or the same level if we're already at the most help. */
export function nextCueLevel(level: CueLevel): CueLevel {
  return Math.min(level + 1, MAX_CUE_LEVEL) as CueLevel;
}

/** Warm feedback after a success. Less help needed = a little extra celebration, never criticism. */
export function successMessage(level: CueLevel): string {
  const messages: Record<CueLevel, string> = {
    1: "Wonderful! You found it all by yourself.",
    2: "Great job! You got it.",
    3: "Yes! Well done.",
    4: "You did it! Nice work.",
    5: "Lovely! Saying it out loud is great practice.",
  };
  return messages[level];
}
