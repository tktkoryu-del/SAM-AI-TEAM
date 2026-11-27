import { describe, expect, it } from "vitest";
import { authorizeRole, readBearerToken, type AuthenticatedUser } from "../server/auth/contracts";

describe("readBearerToken", () => {
  it("accepts a bearer token", () => expect(readBearerToken("Bearer abc.def_123")).toBe("abc.def_123"));
  it("rejects missing and malformed headers", () => {
    expect(readBearerToken(undefined)).toBeNull();
    expect(readBearerToken("Basic abc")).toBeNull();
    expect(readBearerToken("Bearer token with spaces")).toBeNull();
  });
});

describe("authorizeRole", () => {
  const user: AuthenticatedUser = {
    id: "user-1", subject: "subject-1", email: "user@example.com",
    emailVerified: true, role: "user", status: "active",
  };
  it("allows an active user for user-level access", () => expect(authorizeRole(user, "user").ok).toBe(true));
  it("denies admin access to a normal user", () => expect(authorizeRole(user, "admin")).toMatchObject({ ok: false, code: "admin_required" }));
  it("denies suspended users", () => expect(authorizeRole({ ...user, status: "suspended" }, "user")).toMatchObject({ ok: false, code: "account_unavailable" }));
});
