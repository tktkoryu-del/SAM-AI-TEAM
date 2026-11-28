import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());

describe("public landing page claims and onboarding", () => {
  const home = readFileSync(resolve(root, "index.html"), "utf8");
  const portal = readFileSync(resolve(root, "portal.js"), "utf8");
  const authClient = readFileSync(resolve(root, "auth-client.js"), "utf8");

  it("labels 100K as a community ambition, not a verified user count", () => {
    expect(home).toContain("هدف SAM الطموح");
    expect(home).toContain("100K");
    expect(home).not.toContain("100K مستخدم");
    expect(home).toContain("لا ندّعي أرقام مستخدمين غير متحققة");
  });

  it("uses the official SAM YouTube uploads playlist for the video showcase", () => {
    expect(home).toContain("youtube-nocookie.com/embed/videoseries");
    expect(home).toContain("UU87tsEh72BV5rn43txHZoXw");
    expect(home).toContain("مكتبة فيديوهات SAM الرسمية");
  });

  it("provides a clear three-step onboarding guide", () => {
    expect(home).toContain("كيف تستخدم SAM؟");
    expect(home).toContain("أنشئ حسابك");
    expect(home).toContain("اكتب وصفاً واضحاً");
    expect(home).toContain("أنشئ واحفظ");
  });

  it("keeps Google OAuth wired to Supabase instead of hiding the sign-in button", () => {
    expect(authClient).toContain("signInWithOAuth");
    expect(authClient).toContain('provider:"google"');
    expect(authClient).not.toContain('google.remove()');
  });

  it("explains the one-time 50-credit welcome grant consistently with the backend", () => {
    expect(portal).toContain("يُضاف 50 رصيداً ترحيبياً مرة واحدة");
    expect(portal).not.toContain("الأرصدة لا تُمنح قبل تفعيل نظام الفوترة");
  });
});
