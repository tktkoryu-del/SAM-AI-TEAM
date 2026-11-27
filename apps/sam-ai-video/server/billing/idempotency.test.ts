import { describe, expect, it } from "vitest";
import { assertGenerationReplayMatches } from "./idempotency";

const request = { prompt: "A cinematic mountain sunrise", durationSeconds: 10, aspectRatio: "16:9", reservedCredits: 50n };
const existing = { prompt: request.prompt, duration_seconds: 10, aspect_ratio: "16:9", reserved_credits: "50" };

describe("assertGenerationReplayMatches", () => {
  it("accepts an exact replay", () => {
    expect(() => assertGenerationReplayMatches(existing, request)).not.toThrow();
  });
  it("compares normalized prompts", () => {
    expect(() => assertGenerationReplayMatches(existing, { ...request, prompt: "  A cinematic mountain sunrise  " })).not.toThrow();
  });
  it.each([
    { ...request, prompt: "Different prompt" },
    { ...request, durationSeconds: 5 },
    { ...request, aspectRatio: "9:16" },
    { ...request, reservedCredits: 51n },
  ])("rejects a replay whose request differs", changed => {
    expect(() => assertGenerationReplayMatches(existing, changed)).toThrow("IDEMPOTENCY_CONFLICT");
  });
});
