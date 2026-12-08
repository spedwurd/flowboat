// Tests for the cueing hierarchy. Run with: npm test
import { describe, expect, it } from "vitest";
import { buildCue, firstSound, meaningCueText, nextCueLevel, writtenCue, type CueItem } from "./cues";

const mug: CueItem = { kind: "object", word: "mug", meaningCue: "Something you drink coffee from.", hasVoiceCue: false };
const ethan: CueItem = { kind: "person", word: "Ethan", meaningCue: "your grandson", hasVoiceCue: true };

describe("firstSound", () => {
  it("uses simple letter sounds", () => {
    expect(firstSound("mug")).toEqual({ show: "mm", say: "mmm" });
    expect(firstSound("Biscuit")).toEqual({ show: "b", say: "buh" });
  });
  it("treats two-letter sounds as one sound", () => {
    expect(firstSound("shoe").show).toBe("sh");
    expect(firstSound("phone").show).toBe("f");
  });
  it("skips silent letters", () => {
    expect(firstSound("knife").show).toBe("n");
    expect(firstSound("wrench").show).toBe("r");
  });
  it("handles soft c", () => {
    expect(firstSound("city").show).toBe("ss");
    expect(firstSound("cake").show).toBe("k");
  });
  it("uses the first word of a phrase", () => {
    expect(firstSound("hockey stick").show).toBe("h");
  });
});

describe("writtenCue", () => {
  it("reveals about half of the word", () => {
    expect(writtenCue("mug")).toBe("MU_");
    expect(writtenCue("Ethan")).toBe("ETH__");
  });
  it("hides later words in a phrase", () => {
    expect(writtenCue("hockey stick")).toBe("HOC___ _____");
  });
  it("always reveals at least one letter", () => {
    expect(writtenCue("a")).toBe("A");
  });
});

describe("meaningCueText", () => {
  it("keeps full sentences", () => {
    expect(meaningCueText("object", "Something you drink coffee from.")).toBe("Something you drink coffee from.");
  });
  it("turns a short relationship into a sentence", () => {
    expect(meaningCueText("person", "your grandson")).toBe("This is your grandson.");
  });
  it("has a gentle default when the family left it empty", () => {
    expect(meaningCueText("person", null)).toBe("This is someone you know.");
    expect(meaningCueText("object", "  ")).toBe("Think about what you use it for.");
  });
});

describe("buildCue", () => {
  it("level 1 just asks the question", () => {
    expect(buildCue(mug, 1).text).toBe("What is this?");
    expect(buildCue(ethan, 1).text).toBe("Who is this?");
  });
  it("level 3 says the first sound", () => {
    expect(buildCue(mug, 3).text).toBe("It starts with “mm”…");
  });
  it("level 4 shows and spells the first letters", () => {
    const cue = buildCue(mug, 4);
    expect(cue.written).toBe("MU_");
    expect(cue.speak).toBe("It starts with the letters M, U");
  });
  it("level 5 uses the family voice when there is one", () => {
    expect(buildCue(ethan, 5).playVoiceCue).toBe(true);
    expect(buildCue(mug, 5).playVoiceCue).toBe(false);
    expect(buildCue(mug, 5).fullWord).toBe("mug");
  });
});

describe("nextCueLevel", () => {
  it("adds help one step at a time and stops at 5", () => {
    expect(nextCueLevel(1)).toBe(2);
    expect(nextCueLevel(5)).toBe(5);
  });
});
