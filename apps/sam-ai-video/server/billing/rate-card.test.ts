import { describe, expect, it } from "vitest";
import { generationReservationForProvider } from "./rate-card";

describe("generationReservationForProvider", () => {
  it("does not charge SAM credits for the free Agnes preview rate", () => {
    expect(generationReservationForProvider("agnes")).toBe(0n);
  });

  it.each(["fal", "google", "unknown"])("keeps %s unavailable without an approved paid rate card", provider => {
    expect(() => generationReservationForProvider(provider)).toThrow("PAID_GENERATION_DISABLED");
  });
});
