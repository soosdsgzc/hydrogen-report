/** 正文 Markdown 的轻量解析（只输出结构化块，由 React 正常转义渲染，不拼 HTML）。 */

export type ContentBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

export function parseChapterContent(content: string): ContentBlock[] {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ContentBlock[] = [];
  let paragraphLines: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", text: paragraphLines.join("\n") });
      paragraphLines = [];
    }
  };
  const flushList = () => {
    if (list && list.items.length > 0) {
      blocks.push({ type: "list", ordered: list.ordered, items: list.items });
    }
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const text = heading[1].trim();
      if (text) blocks.push({ type: "heading", text });
      continue;
    }
    const ordered = /^(\d+)[.、)]\s+(.*)$/.exec(line);
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (ordered || bullet) {
      flushParagraph();
      const isOrdered = Boolean(ordered);
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      const text = (ordered ? ordered[2] : (bullet?.[1] ?? "")).trim();
      if (text) list.items.push(text);
      continue;
    }
    flushList();
    paragraphLines.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

/** 章节展示标题：章标题若已含“第 X 章”前缀就不重复加序号。 */
export function chapterHeading(chapter: { seq: number; title: string }): string {
  const title = (chapter.title || "").trim();
  if (!title) return `第 ${chapter.seq} 章`;
  if (/^第[一二三四五六七八九十百0-9]+章/.test(title)) return title;
  return `第 ${chapter.seq} 章 ${title}`;
}
