import { build } from "esbuild";
import { compile } from "tailwindcss";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const read = (file) => readFile(file, "utf8");
const src = (await readdir("src", { recursive: true })).filter((p) => /\.tsx?$/.test(p)).sort();
const files = await Promise.all(src.map((p) => read("src/" + p)));
const candidates = [...new Set(files.join("\n").match(/[^\s'"<>{}\x60]+/g))].sort();
const globals = (await read("src/app/globals.css"))
  .replace('@import "tailwindcss";', () => "");
const css = (await compile(await read("node_modules/tailwindcss/index.css") + "\n" + globals + "\n"
  + await read("src/app/reports/workspace.css"))).build(candidates);

const assets = new Map();
for (const path of ["brand.svg", "hydrogen.webp", "wind-farm.webp"]) {
  const type = path.endsWith(".svg") ? "svg+xml" : "webp";
  assets.set(path, "data:image/" + type + ";base64," + (await readFile("assets/" + path)).toString("base64"));
}
const art = css.replace(/url\(['"]?\/([^'")]+)['"]?\)/g, (_, name) => {
  if (!assets.has(name)) throw new Error("Missing image " + name);
  return 'url("' + assets.get(name) + '")';
});
const js = await build({
  entryPoints: ["src/main.tsx"], bundle: true, write: false, minify: true,
  target: "es2022", charset: "utf8", legalComments: "none", format: "iife",
  define: { "process.env.NODE_ENV": '"production"' }
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const sha = createHash("sha256").update(script).digest("base64");
const policy = [
  "default-src 'none'", "script-src 'sha256-" + sha + "'", "style-src 'unsafe-inline'",
  "img-src data: blob:", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"
].join("; ");
const dependencies = ["react", "react-dom", "scheduler", "fflate", "tailwindcss"];
const notice = (await Promise.all(dependencies.map(async (dep) => {
  const base = "node_modules/" + dep + "/";
  return dep + " " + JSON.parse(await read(base + "package.json")).version + "\n\n"
    + (await read(base + "LICENSE")).trim().replace(/[ \t]+$/gm, "");
}))).join("\n\n").replaceAll("--", "—");
await writeFile("THIRD_PARTY_LICENSES.txt", notice + "\n");
const html = [
  "<!doctype html>", '<html lang="zh-CN"><head>', '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="referrer" content="no-referrer">',
  '<meta name="description" content="试编一份氢能项目可研报告，改九章大纲、接着写剩余章节、导出 Word。演示只使用本地模板。">',
  '<title>氢研 · 氢能项目可行性研究｜交互演示</title>',
  '<link rel="icon" href="' + assets.get("brand.svg") + '">',
  '<style>' + art + '</style></head><body>',
  '<div id="app"></div><noscript>请启用 JavaScript 体验本地报告演示。</noscript>',
  '<script>' + script + '</script>',
  '<!--\n' + notice + '\n-->', '</body></html>', ""
].join("\n");
await writeFile("index.html", html);
console.log("Built index.html (" + Buffer.byteLength(html) + " bytes).");
