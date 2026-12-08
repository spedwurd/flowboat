// Canned label suggestions for the sample photos in demo-assets/upload-samples/.
// If the AI is unreachable during a live demo (bad Wi-Fi, no API key), uploading one of these
// sample photos still shows realistic suggestions, so the demo never stalls.
// Matched by the photo's original file name.
import type { SuggestedLabel } from "./anthropic";

const SAMPLE_LABELS: Record<string, SuggestedLabel[]> = {
  "kitchen-table.png": [
    { word: "teapot", meaningCue: "You make hot tea in this." },
    { word: "apple", meaningCue: "A crunchy red fruit." },
    { word: "glasses", meaningCue: "You wear these to see better." },
    { word: "book", meaningCue: "Something with pages that you read." },
  ],
};

export function cannedLabelsFor(fileName: string | null | undefined): SuggestedLabel[] | null {
  if (!fileName) return null;
  return SAMPLE_LABELS[fileName.toLowerCase()] ?? null;
}
