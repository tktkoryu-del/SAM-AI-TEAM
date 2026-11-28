import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const ignored = new Set(["node_modules", ".git", "dist", "coverage"]);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (entry.isDirectory()) return ignored.has(entry.name) ? [] : walk(path.join(dir, entry.name));
  return [path.join(dir, entry.name)];
});
const files = walk(root);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
const jsFiles = files.filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));
const errors = [];

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) errors.push(`JavaScript syntax error: ${path.relative(root, file)}\n${result.stderr || result.stdout}`);
}

for (const file of htmlFiles) {
  const source = fs.readFileSync(file, "utf8");
  const refs = [
    ...source.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi),
    ...source.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi),
  ];
  for (const match of refs) {
    const ref = match[1].trim();
    if (!ref || /^(?:https?:|data:|\/\/|#)/i.test(ref)) continue;
    const pathname = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
    if (!pathname) continue;
    const target = path.resolve(path.dirname(file), pathname);
    if (!target.startsWith(root + path.sep) && target !== root) {
      errors.push(`Reference escapes app root: ${path.relative(root, file)} -> ${ref}`);
    } else if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      errors.push(`Missing local asset: ${path.relative(root, file)} -> ${ref}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n\n"));
  process.exit(1);
}
console.log(`Static asset audit passed: ${htmlFiles.length} HTML files, ${jsFiles.length} JavaScript files.`);
