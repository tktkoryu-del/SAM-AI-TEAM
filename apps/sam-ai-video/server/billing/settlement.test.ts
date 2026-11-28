import { describe, expect, it } from "vitest";
import { calculateGenerationSettlement } from "./settlement";

describe("calculateGenerationSettlement", () => {
  it("captures the full reservation by default after success", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 100n, outcome: "succeeded" })).toEqual({
      actualCredits: 100n, refundedCredits: 0n, capturedCredits: 100n,
    });
  });

  it("refunds unused credits after a partial successful generation", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 100n, outcome: "succeeded", actualCredits: 35n })).toEqual({
      actualCredits: 35n, refundedCredits: 65n, capturedCredits: 35n,
    });
  });

  it("returns the full reservation after a failed generation", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 100n, outcome: "failed" })).toEqual({
      actualCredits: 0n, refundedCredits: 100n, capturedCredits: 0n,
    });
  });

  it("returns the full reservation after cancellation", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 100n, outcome: "cancelled" })).toEqual({
      actualCredits: 0n, refundedCredits: 100n, capturedCredits: 0n,
    });
  });

  it("allows a successful zero-credit result", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 12n, outcome: "succeeded", actualCredits: 0n }).refundedCredits).toBe(12n);
  });

  it("supports a zero-credit free generation without a refund or capture", () => {
    expect(calculateGenerationSettlement({ reservedCredits: 0n, outcome: "succeeded" })).toEqual({
      actualCredits: 0n, refundedCredits: 0n, capturedCredits: 0n,
    });
    expect(calculateGenerationSettlement({ reservedCredits: 0n, outcome: "failed" })).toEqual({
      actualCredits: 0n, refundedCredits: 0n, capturedCredits: 0n,
    });
  });

  it("rejects negative reservations", () => {
    expect(() => calculateGenerationSettlement({ reservedCredits: -1n, outcome: "failed" })).toThrow("INVALID_RESERVED_CREDITS");
  });

  it("rejects negative actual usage and usage above reservation", () => {
    expect(() => calculateGenerationSettlement({ reservedCredits: 10n, outcome: "succeeded", actualCredits: -1n })).toThrow("INVALID_ACTUAL_CREDITS");
    expect(() => calculateGenerationSettlement({ reservedCredits: 10n, outcome: "succeeded", actualCredits: 11n })).toThrow("INVALID_ACTUAL_CREDITS");
  });
});
