import { describe, expect, it } from "vitest";
import { getTrustedClientIp } from "../server/auth/client-ip";

describe("trusted client IP resolution", () => {
  it("uses Vercel's edge-provided x-real-ip address", () => {
    expect(getTrustedClientIp({ "x-real-ip": "203.0.113.10" }, "127.0.0.1", true)).toBe("203.0.113.10");
  });

  it("does not trust x-real-ip on non-Vercel deployments", () => {
    expect(getTrustedClientIp({ "x-real-ip": "203.0.113.99" }, "127.0.0.1", false)).toBe("127.0.0.1");
  });

  it("does not trust arbitrary x-forwarded-for input", () => {
    expect(getTrustedClientIp({ "x-forwarded-for": "198.51.100.7" }, "127.0.0.1")).toBe("127.0.0.1");
  });

  it("falls back when the edge header is missing or invalid", () => {
    expect(getTrustedClientIp({}, "2001:db8::1")).toBe("2001:db8::1");
    expect(getTrustedClientIp({ "x-real-ip": "not-an-ip" }, "127.0.0.1", true)).toBe("127.0.0.1");
    expect(getTrustedClientIp({}, undefined)).toBe("unknown");
  });
});
