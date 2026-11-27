import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const [html, js, css] = await Promise.all([
  readFile(new URL("index.html", root), "utf8"),
  readFile(new URL("app.js", root), "utf8"),
  readFile(new URL("styles.css", root), "utf8"),
]);

test("HTML exposes all controls referenced by the client script", () => {
  for (const id of ["language", "prompt", "counter", "chooseImage", "imageInput", "previewImg", "imagePreview", "removeImage", "dropzone", "generate", "toast"]) {
    assert.match(html, new RegExp('id="' + id + '"'), `Missing #${id}`);
  }
});

test("all three locales exist and include generation guard messages", () => {
  for (const locale of ["ar", "en", "tr"]) {
    assert.match(js, new RegExp("\\b" + locale + ":\\s*\\{"));
  }
  for (const key of ["emptyPrompt", "engineNotice", "imageTooLarge", "imageInvalid"]) {
    assert.match(js, new RegExp("\\b" + key + ":"));
  }
});

test("image upload is constrained to supported image formats and 8 MB", () => {
  assert.match(html, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(js, /8\s*\*\s*1024\s*\*\s*1024/);
  assert.match(js, /allowed\.includes\(file\.type\)/);
});

test("studio submits only to the local preview API and never calls a video provider", () => {
  assert.match(js, /fetch\("\/api\/v1\/generations"/);
  assert.match(js, /previewQueued/);
  assert.match(js, /imageNotUploaded/);
  assert.doesNotMatch(js, /fal\.ai|runwayml\.com|replicate\.com/);
  assert.doesNotMatch(js, /XMLHttpRequest/);
});

test("hidden image preview remains hidden until a file is selected", () => {
  assert.match(html, /id="imagePreview" class="image-preview" hidden/);
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important\s*\}/);
});

test("login control gives an honest preview-only message", () => {
  assert.match(js, /loginNotice:/);
  assert.match(js, /login-btn.*loginNotice/);
});

test("invalid image selections can be retried and preview URLs are released", () => {
  assert.match(js, /imageInvalid\);\$\("#imageInput"\)\.value=""/);
  assert.match(js, /pagehide.*revokeObjectURL/s);
});

test("external social links use safe target attributes", () => {
  const links = [...html.matchAll(/<a[^>]+target="_blank"[^>]*>/g)].map(m => m[0]);
  assert.ok(links.length >= 4);
  for (const link of links) assert.match(link, /rel="noopener noreferrer"/);
});


test("community rewards invite authentic feedback without rewarding YouTube engagement metrics", () => {
  assert.match(html, /id="community"/);
  assert.match(html, /communityAnswer/);
  assert.match(html, /youtube\.com\/channel\/UC87tsEh72BV5rn43txHZoXw/);
  assert.match(html, /communityNote/);
  assert.match(js, /communityThanks/);
  assert.match(js, /communityChoose/);
  assert.doesNotMatch(html, /subscribe.{0,80}(reward|credits|discount)|like.{0,80}(reward|credits|discount)/i);
  for (const locale of ["ar", "en", "tr"]) assert.match(js, new RegExp("\\b" + locale + ":\\s*\\{[^}]*communityTitle"));
});


test("header exposes accessible profile and notification controls with a safe avatar fallback", () => {
  assert.match(html, /class="notification-btn"[^>]+aria-label="Notifications"/);
  assert.match(html, /class="profile-btn"[^>]+aria-label="SAM profile"/);
  assert.match(html, /assets\/sam-profile\.webp/);
  assert.match(html, /class="profile-initials"/);
  assert.match(js, /\.notification-btn.*addEventListener/);
  assert.match(js, /\.profile-btn.*addEventListener/);
});
