import type { OutlineChapter } from "./api/types";

export function cloneChapters(chapters: OutlineChapter[]): OutlineChapter[] {
  return chapters.map((c) => ({ title: c.title, subtitles: [...c.subtitles] }));
}

export function chapterChanged(ch: OutlineChapter, original: OutlineChapter | undefined) {
  return (
    !original ||
    ch.title !== original.title ||
    ch.subtitles.length !== original.subtitles.length ||
    ch.subtitles.some((s, i) => s !== original.subtitles[i])
  );
}

/** 提交前清理：去首尾空白、丢掉空子标题。 */
export function cleanChapters(chapters: OutlineChapter[]): OutlineChapter[] {
  return chapters.map((c) => ({
    title: c.title.trim(),
    subtitles: c.subtitles.map((s) => s.trim()).filter((s) => s.length > 0),
  }));
}

/** 前端校验（与大纲结构对齐）：恰好九章、章标题非空且不超过 100 字。 */
export function validateChapters(chapters: OutlineChapter[]): Record<string, string> {
  const errors: Record<string, string> = {};
  if (chapters.length !== 9) {
    errors._global = "大纲必须恰好包含 9 个一级章节，请重新生成";
  }
  chapters.forEach((ch, i) => {
    const title = ch.title.trim();
    if (!title) errors[`title-${i}`] = "章标题不能为空";
    else if (title.length > 100) errors[`title-${i}`] = "章标题最多 100 个字";
  });
  return errors;
}
