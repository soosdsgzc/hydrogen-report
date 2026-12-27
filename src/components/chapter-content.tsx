import { memo, type ReactNode } from "react";

import { parseChapterContent } from "@/lib/content";

function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

/** 模型正文的安全预览：只按 Markdown 常见结构转成 React 节点，不渲染原始 HTML。 */
export const ChapterContent = memo(function ChapterContent({ content }: { content: string }) {
  const blocks = parseChapterContent(content);
  if (blocks.length === 0) {
    return <p className="mt-3 text-sm text-[var(--color-muted)]">（本章正文为空）</p>;
  }
  return (
    <div className="chapter-copy mt-5 flex flex-col gap-4 text-base leading-8">
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          return (
            <h4 key={i} className="mt-3 break-words text-lg font-semibold text-[var(--color-text)]">
              {renderInline(block.text)}
            </h4>
          );
        }
        if (block.type === "list") {
          const items = block.items.map((item, j) => (
            <li key={j} className="break-words">
              {renderInline(item)}
            </li>
          ));
          return block.ordered ? (
            <ol key={i} className="list-decimal space-y-1 pl-5">
              {items}
            </ol>
          ) : (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {items}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
});
