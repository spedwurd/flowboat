// Photo labeling with Claude (Anthropic API). SERVER ONLY: the API key must never reach the browser.
//
// We send one family photo and ask for everyday object words plus a "meaning cue" for each one.
// Structured outputs make Claude reply in an exact JSON shape (checked by the zod schema below), so
// we never have to guess-parse free text. People are deliberately skipped: the family types names
// themselves, and we never do face recognition.
import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export interface SuggestedLabel {
  word: string;
  meaningCue: string;
}

export type ImageType = "image/jpeg" | "image/png" | "image/webp";

// The exact JSON shape Claude must return.
const LabelSchema = z.object({
  objects: z.array(
    z.object({
      word: z.string(),
      meaning_cue: z.string(),
    }),
  ),
});

const LABEL_INSTRUCTIONS = `You help families create word-finding practice for a loved one who has aphasia after a stroke.
You will see one family photo. List the clearest concrete objects or animals in it that a person could practice naming.

Rules:
- At most 6 items, most noticeable first.
- Use the everyday word an adult would say out loud: "mug", not "ceramic drinking vessel". One or two words, lowercase.
- Never identify, name, or describe people (no faces, identities, ages, or appearance). Skip people entirely; the family adds names themselves.
- For each item, write a meaning cue: one short, warm sentence (under 10 words) that describes what it is or what it is used for, WITHOUT using the word itself. Example for "mug": "Something you drink coffee from."
- If there are no clear objects, return an empty list.`;

/** The model ID comes from the environment, so it can be changed without touching code. */
export function modelId(): string {
  return process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
}

export function isAnthropicConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Asks Claude for label suggestions. Throws on network/API errors (the caller falls back gracefully). */
export async function suggestLabelsWithClaude(imageBase64: string, mediaType: ImageType): Promise<SuggestedLabel[]> {
  // new Anthropic() reads ANTHROPIC_API_KEY from the environment.
  // A short timeout keeps the family (and a live demo!) from waiting forever.
  const client = new Anthropic({ timeout: 45_000, maxRetries: 1 });

  const response = await client.beta.messages.parse({
    model: modelId(),
    max_tokens: 4000,
    // If the main model declines a request for safety reasons, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // "low" effort: labeling a photo is a simple task, so we keep it fast and cheap.
    output_config: { effort: "low", format: betaZodOutputFormat(LabelSchema) },
    system: LABEL_INSTRUCTIONS,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          { type: "text", text: "Suggest practice words for this photo." },
        ],
      },
    ],
  });

  // Always check why the model stopped before trusting the content.
  if (response.stop_reason === "refusal" || !response.parsed_output) return [];

  return cleanLabels(
    response.parsed_output.objects.map((o) => ({ word: o.word, meaningCue: o.meaning_cue })),
  );
}

/** Trims, removes duplicates/empties, and enforces the same length limits as the database. */
export function cleanLabels(labels: SuggestedLabel[]): SuggestedLabel[] {
  const seen = new Set<string>();
  const result: SuggestedLabel[] = [];
  for (const label of labels) {
    const word = label.word.trim().toLowerCase().slice(0, 40);
    const meaningCue = label.meaningCue.trim().slice(0, 120);
    if (!word || seen.has(word)) continue;
    seen.add(word);
    result.push({ word, meaningCue });
  }
  return result.slice(0, 6);
}
