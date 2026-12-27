import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { strFromU8, unzipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const bundle = await build({
  entryPoints: ["src/lib/api/index.ts"], bundle: true, write: false,
  format: "esm", platform: "browser", target: "es2022",
});
const url = "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64");
const db = new Map();
globalThis.sessionStorage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) };
let version = 0;
const open = () => import(url + "#" + (++version));
const { reportsApi: api, resetSamples } = await open();

test("four examples have distinct states and detached snapshots", async () => {
  const list = await api.list();
  assert.equal(list.length, 4);
  assert.equal(list.some((r) => "chapters" in r), false);
  const preview = await api.get("erdos");
  assert.equal(preview.chapters.filter((c) => c.content).length, 6);
  preview.chapters[0].content = "changed";
  assert.notEqual((await api.get("erdos")).chapters[0].content, "changed");
  await assert.rejects(api.get("unknown"), { code: "not_found" });
  await assert.rejects(api.exportDocx("erdos"), { code: "incomplete" });
});

test("resume only 7 through 9, survive reload, reject duplicates, regenerate a single section", async () => {
  const clock = Date.now;
  let t = clock();
  Date.now = () => t;
  try {
    const before = (await api.get("erdos")).chapters.slice(0, 6);
    assert.deepEqual((await api.generateChapters("erdos")).seqs, [7, 8, 9]);
    await assert.rejects(api.generateChapters("erdos"), { code: "generation_running" });
    t += 750;
    assert.equal((await api.get("erdos")).chapters.filter((c) => c.content).length, 7);
    const { reportsApi: next } = await open();
    t += 2000;
    const finished = await next.get("erdos");
    assert.equal(finished.status, "内容已生成");
    assert.deepEqual(before, finished.chapters.slice(0, 6));
    assert.deepEqual((await next.generateChapters("erdos")).seqs, []);
    assert.deepEqual((await next.generateChapters("erdos", 4)).seqs, [4]);
    assert.equal((await next.get("erdos")).chapters[3].status, "生成中");
    t += 1000;
    assert.equal((await next.get("erdos")).status, "内容已生成");
    await assert.rejects(next.generateChapters("erdos", 10), { code: "invalid_input" });
  } finally { Date.now = clock; resetSamples(); }
});

test("all three example descriptions produce different fields, reject empty and oversized input", async () => {
  const composer = await readFile("src/app/reports/composer.tsx", "utf8");
  const texts = [...composer.matchAll(/"(拟在[^"]+)"/g)].map((m) => m[1]);
  assert.equal(texts.length, 3);
  const entries = await Promise.all(texts.map((t) => api.create(t)));
  assert.deepEqual(entries.map((r) => r.project_info.scale), ["年产绿氢 1 万吨", "日加氢能力 1000 公斤", "日配送能力 5 吨"]);
  assert.deepEqual(entries.map((r) => r.project_info.location), ["内蒙古 · 鄂尔多斯", "山东 · 东营", "河北 · 张家口"]);
  await assert.rejects(api.create("  "), { code: "invalid_input" });
  await assert.rejects(api.create("字".repeat(2001)), { code: "invalid_input" });
  await assert.rejects(api.confirmOutline(entries[0].id), { code: "outline_missing" });
  await assert.rejects(api.generateChapters(entries[0].id), { code: "outline_missing" });
  const ctrl = new AbortController();
  await assert.rejects(api.generateOutlineStream(entries[0].id, {
    signal: ctrl.signal, onChunk: () => ctrl.abort(),
  }), { name: "AbortError" });
  assert.equal((await api.get(entries[0].id)).outline, null);
});

test("nine-part outline, edits, locking, local Word file with escaped text and no external links", async () => {
  const { id } = await api.create("项目名称：样例 <A&B>，地点：虚构园区，规模：日供氢 1 吨");
  const chunks = [];
  const { outline } = await api.generateOutlineStream(id, { onChunk: (s) => chunks.push(s) });
  assert.equal(chunks.length, 9);
  await assert.rejects(api.updateOutline(id, { chapters: outline.chapters.slice(0, 8) }), { code: "invalid_input" });
  outline.chapters[0].title = "   ";
  await assert.rejects(api.updateOutline(id, outline), { code: "invalid_input" });
  outline.chapters[0].title = "第一章 研究范围";
  outline.chapters[0].subtitles = ["研究结论", "项目概况", "待审 <A&B>"];
  await api.updateOutline(id, outline);
  await api.confirmOutline(id);
  await assert.rejects(api.updateOutline(id, outline), { code: "already_confirmed" });
  assert.equal((await api.generateChapters(id)).seqs.length, 9);
  const clock = Date.now;
  Date.now = () => clock() + 12000;
  try {
    const { blob, filename } = await api.exportDocx(id);
    assert.ok(filename.endsWith(".docx") && !/[<>\x00-\x1f/\\]/.test(filename));
    const parts = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const text = strFromU8(parts["word/document.xml"]);
    assert.equal(text.match(/w:val="Heading1"/g).length, 9);
    assert.ok(text.includes("第一章 研究范围") && text.includes("待审 &lt;A&amp;B&gt;"));
    assert.ok(text.indexOf("本轮先明确") < text.indexOf("需求中记录"));
    assert.ok(text.includes("示例工作稿"));
    assert.ok(Object.values(parts).every((file) => !strFromU8(file).includes('TargetMode="External"')));
  } finally { Date.now = clock; }
  resetSamples();
  assert.equal((await api.get(id)).status, "内容已生成");
  assert.equal((await api.get("erdos")).chapters.filter((ch) => ch.content).length, 6);
});

test("standalone build has no external loads and authorizes exactly its embedded script", async () => {
  const html = await readFile("index.html", "utf8");
  assert.ok(html.includes("connect-src 'none'") && html.includes("form-action 'none'"));
  assert.doesNotMatch(html, /<(?:script|link|img)\s[^>]*(?:src|href)=["'](?:https?:|\/\/)/i);
  assert.doesNotMatch(html, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
  assert.ok(html.includes("script-src 'sha256-" + hash + "'"));
});
