import { describe, expect, it } from "vitest";
import { parseGenerationRequest } from "./request";

describe("parseGenerationRequest", () => {
  it("normalizes prompt whitespace and applies documented defaults", () => {
    expect(parseGenerationRequest({ prompt: "  a short film  " })).toEqual({
      ok: true,
      value: { prompt: "a short film", duration: 5, aspectRatio: "16:9" },
    });
  });

  it("accepts every supported duration and aspect ratio", () => {
    for (const duration of [4, 5, 6, 8, 10]) {
      for (const aspectRatio of ["16:9", "9:16", "1:1"]) {
        expect(parseGenerationRequest({ prompt: "scene", duration, aspectRatio }).ok).toBe(true);
      }
    }
  });

  it("rejects missing, blank, non-string, and oversized prompts", () => {
    expect(parseGenerationRequest({}).ok).toBe(false);
    expect(parseGenerationRequest({ prompt: "   " })).toMatchObject({ ok: false, error: "invalid_prompt" });
    expect(parseGenerationRequest({ prompt: 123 })).toMatchObject({ ok: false, error: "invalid_prompt" });
    expect(parseGenerationRequest({ prompt: "x".repeat(2001) })).toMatchObject({ ok: false, error: "invalid_prompt" });
  });

  it("rejects unsupported values without coercing strings or booleans", () => {
    expect(parseGenerationRequest({ prompt: "scene", duration: 30 })).toMatchObject({ ok: false, error: "unsupported_generation_options" });
    expect(parseGenerationRequest({ prompt: "scene", duration: 7 })).toMatchObject({ ok: false, error: "unsupported_generation_options" });
    expect(parseGenerationRequest({ prompt: "scene", duration: "8" })).toMatchObject({ ok: false, error: "unsupported_generation_options" });
    expect(parseGenerationRequest({ prompt: "scene", duration: true })).toMatchObject({ ok: false, error: "unsupported_generation_options" });
    expect(parseGenerationRequest({ prompt: "scene", aspectRatio: "4:3" })).toMatchObject({ ok: false, error: "unsupported_generation_options" });
  });

  it("accepts a valid image asset reference and rejects malformed IDs", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(parseGenerationRequest({ prompt: "scene", imageAssetId: id })).toMatchObject({
      ok: true,
      value: { imageAssetId: id },
    });
    expect(parseGenerationRequest({ prompt: "scene", imageAssetId: "not-an-id" })).toMatchObject({
      ok: false,
      error: "unsupported_generation_options",
    });
  });

  it("rejects arrays and null bodies", () => {
    expect(parseGenerationRequest(null)).toMatchObject({ ok: false, error: "invalid_prompt" });
    expect(parseGenerationRequest([])).toMatchObject({ ok: false, error: "invalid_prompt" });
  });
});
