import { body, chaptersOf, examples, projectFrom, template } from "../examples";
import { cleanChapters, validateChapters } from "../outline";
import { makeAppError } from "./client";
import { exportDocument } from "../word";
import type { ChaptersTask, Outline, OutlineStreamDone, ReportDetail, ReportOut } from "./types";

type Run = { start: number; seqs: number[] };
type Entry = ReportDetail & { run?: Run };
const KEY = "hydrogen-report.demo.v1";
const STEP_MS = 720;
const MAX_CUSTOM = 20;
const samples = examples();
const predefined = (r: Entry) => samples.some((s) => r.id === s.id);

function restore(): Entry[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null") as Entry[];
    if (Array.isArray(saved) && saved.length <= MAX_CUSTOM + samples.length &&
      saved.every((r) => typeof r.id === "string" && r.project_info && Array.isArray(r.chapters)) &&
      samples.every((r) => saved.some((s) => s.id === r.id))) return saved;
  } catch { /* 不允许存储时，仅保留在内存中。 */ }
  return structuredClone(samples);
}

let rows = restore();

function persist() {
  try { sessionStorage.setItem(KEY, JSON.stringify(rows)); }
  catch { /* 文件模式和隐私模式仍可在本页完成演示。 */ }
}

export function resetSamples() {
  rows = [...structuredClone(samples), ...rows.filter((row) => !predefined(row))];
  persist();
}

const now = () => new Date().toISOString();
function save(row: Entry) {
  row.updated_at = now();
  persist();
}

// 每次读取时只结算到当前时刻。切换页面、暂停轮询或刷新后仍能从同一批任务继续。
function tick(row: Entry) {
  if (!row.run) return;
  const due = Math.floor((Date.now() - row.run.start) / STEP_MS);
  let changed = false;
  for (const seq of row.run.seqs.slice(0, Math.max(0, due))) {
    const chapter = row.chapters[seq - 1];
    if (chapter.status !== "生成中") continue;
    chapter.content = body(row.project_info, chapter, seq);
    chapter.status = "已完成";
    changed = true;
  }
  if (due >= row.run.seqs.length) {
    delete row.run;
    if (row.chapters.every((ch) => ch.status === "已完成")) row.status = "内容已生成";
  }
  if (changed) save(row);
}

function get(id: string) {
  const row = rows.find((r) => r.id === id);
  if (!row) throw makeAppError("not_found", "找不到这份报告。");
  tick(row);
  return row;
}

function editable(id: string) {
  const row = get(id);
  if (row.chapters.length) throw makeAppError("already_confirmed", "大纲已确认，无法再次修改。");
  return row;
}

function summary(row: Entry): ReportOut {
  const { id, name, project_info, status, created_at, updated_at } = row;
  return structuredClone({ id, name, project_info, status, created_at, updated_at });
}

function detail(row: Entry): ReportDetail {
  const { run, ...report } = row;
  return structuredClone(report);
}

type StreamOptions = { signal?: AbortSignal; onChunk?: (text: string) => void };
export function isAbortError(value: unknown) {
  return value instanceof DOMException && value.name === "AbortError";
}

export const reportsApi = {
  async list() {
    rows.forEach(tick);
    return rows.map(summary);
  },

  async get(id: string) {
    return detail(get(id));
  },

  async create(text: string) {
    const input = text.trim();
    if (input.length < 10 || input.length > 2000) throw makeAppError("invalid_input", "请填写 10 至 2000 字的虚构需求。");
    if (rows.length >= MAX_CUSTOM + samples.length) throw makeAppError("invalid_input", "本标签页已创建 20 份演示报告。请先导出需要的文件，再开新标签页体验。");
    const info = projectFrom(input);
    const time = now();
    const row: Entry = {
      id: "local-" + Date.now().toString(36) + "-" + rows.length,
      name: info.project_name + "可行性研究报告", status: "待生成大纲", created_at: time, updated_at: time,
      requirement_text: input, project_info: info, outline: null, outline_edited: false, chapters: [],
    };
    rows.unshift(row);
    persist();
    return summary(row);
  },

  async generateOutlineStream(id: string, { signal, onChunk }: StreamOptions = {}): Promise<OutlineStreamDone> {
    const row = editable(id);
    const outline = template(row.project_info);
    for (const chapter of outline.chapters) {
      signal?.throwIfAborted();
      await new Promise((resolve) => setTimeout(resolve, 135));
      signal?.throwIfAborted();
      onChunk?.(chapter.title + "\n" + chapter.subtitles.join(" · ") + "\n\n");
    }
    signal?.throwIfAborted();
    if (editable(id) !== row) throw makeAppError("not_found", "示例已重置。");
    row.outline = outline;
    row.outline_edited = false;
    row.status = "大纲待确认";
    save(row);
    return {
      report: { id, status: row.status, name: row.name },
      attempt: 1, quality_notes: [], outline: structuredClone(outline),
    };
  },

  async updateOutline(id: string, outline: Outline) {
    const row = editable(id);
    const chapters = cleanChapters(outline.chapters);
    const problems = validateChapters(chapters);
    if (!row.outline || Object.keys(problems).length ||
        chapters.some((ch) => ch.subtitles.length > 30 || ch.subtitles.some((s) => s.length > 160))) {
      throw makeAppError("invalid_input", Object.values(problems)[0] || "每章最多 30 个小节，每个标题最多 160 字。");
    }
    row.outline = { chapters };
    row.outline_edited = true;
    save(row);
    return detail(row);
  },

  async confirmOutline(id: string) {
    const row = editable(id);
    if (!row.outline) throw makeAppError("outline_missing", "请先生成大纲。");
    row.chapters = chaptersOf(id, row.outline, row.project_info);
    row.status = "内容生成中";
    save(row);
    return detail(row);
  },

  async generateChapters(id: string, seq?: number): Promise<ChaptersTask> {
    const row = get(id);
    if (!row.chapters.length) throw makeAppError("outline_missing", "请先确认大纲。");
    if (row.run) throw makeAppError("generation_running", "请等待本次生成结束。");
    const targets = row.chapters.filter((ch) => seq === undefined ? ch.status !== "已完成" : ch.seq === seq);
    if (seq !== undefined && !targets.length) throw makeAppError("invalid_input", "章节编号无效。");
    const seqs = targets.map((ch) => ch.seq);
    if (seqs.length) {
      row.run = { start: Date.now(), seqs };
      row.status = "内容生成中";
      targets.forEach((ch) => { ch.status = "生成中"; ch.failure_reason = null; });
      save(row);
    }
    return { mode: seq === undefined ? "all" : "single", report_id: id, seqs };
  },

  async exportDocx(id: string) {
    const row = get(id);
    if (row.chapters.length !== 9 || row.chapters.some((ch) => ch.status !== "已完成" || !ch.content)) {
      throw makeAppError("incomplete", "九章全部完成后才能导出。");
    }
    return exportDocument(row);
  },
};
