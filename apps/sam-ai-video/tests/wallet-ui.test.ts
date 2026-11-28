import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());

describe("wallet and rewards public copy", () => {
  const home = readFileSync(resolve(root, "index.html"), "utf8");
  const portal = readFileSync(resolve(root, "portal.js"), "utf8");

  it("never presents a hard-coded wallet balance to visitors", () => {
    expect(home).toContain("سجّل الدخول لعرض رصيدك الفعلي");
    expect(home).not.toContain("<strong>120 رصيد</strong>");
  });

  it("does not promise a YouTube reward before verification is implemented", () => {
    expect(home).toContain("التحقق من الاشتراك والمشاهدة ومنح الرصيد غير متصل بعد");
    expect(home).toContain("قيد التجهيز");
    expect(home).not.toContain("10 أرصدة مجانية");
  });

  it("explains the one-time 50-credit welcome grant consistently with the backend", () => {
    expect(portal).toContain("يُضاف 50 رصيداً ترحيبياً مرة واحدة");
    expect(portal).not.toContain("الأرصدة لا تُمنح قبل تفعيل نظام الفوترة");
  });
});
