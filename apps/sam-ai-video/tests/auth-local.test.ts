import { describe, expect, it } from "vitest";
import { isValidLoginPasswordInput } from "../server/auth/local";

describe("local authentication input limits", () => {
  it("accepts non-empty passwords up to 128 characters", () => {
    expect(isValidLoginPasswordInput("a")).toBe(true);
    expect(isValidLoginPasswordInput("x".repeat(128))).toBe(true);
  });

  it("rejects empty, non-string, and oversized passwords before scrypt", () => {
    expect(isValidLoginPasswordInput("")).toBe(false);
    expect(isValidLoginPasswordInput("x".repeat(129))).toBe(false);
    expect(isValidLoginPasswordInput(undefined)).toBe(false);
    expect(isValidLoginPasswordInput(123)).toBe(false);
    expect(isValidLoginPasswordInput(null)).toBe(false);
  });
});
