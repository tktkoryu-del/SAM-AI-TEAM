import { describe, expect, it } from "vitest";
import { authorizeRole, readBearerToken, verifyRequestIdentity, type AuthenticatedUser } from "../server/auth/contracts";

describe("authentication contracts", () => {
  it("parses only a Bearer token", () => {
    expect(readBearerToken("Bearer abc.def_123")).toBe("abc.def_123");
    expect(readBearerToken("Basic abc")).toBeNull();
    expect(readBearerToken("Bearer ")).toBeNull();
  });

  it("rejects missing tokens without invoking a verifier", async () => {
    const result = await verifyRequestIdentity(undefined, undefined, "authenticated");
    expect(result).toEqual({ ok: false, status: 401, code: "missing_token" });
  });

  it("rejects unverified email identities", async () => {
    const result = await verifyRequestIdentity("Bearer valid.token", {
      verifyAccessToken: async () => ({ subject: "sub-1", email: "user@example.com", emailVerified: false }),
    }, "authenticated");
    expect(result).toEqual({ ok: false, status: 401, code: "email_not_verified" });
  });

  it("does not grant admin access to ordinary users", () => {
    const user: AuthenticatedUser = {
      id: "00000000-0000-4000-8000-000000000001",
      subject: "subject",
      email: "user@example.com",
      emailVerified: true,
      role: "user",
      status: "active",
    };
    expect(authorizeRole(user, "admin")).toEqual({ ok: false, status: 403, code: "admin_required" });
    expect(authorizeRole(user, "user").ok).toBe(true);
  });
});
