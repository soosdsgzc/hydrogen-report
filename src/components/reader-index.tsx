import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ChapterOut } from "@/lib/api/types";
import { chapterHeading } from "@/lib/content";
import { chapterLabel } from "./outline-editor";

function jumpTo(seq: number) {
  const target = document.getElementById("chapter-" + seq);
  target?.scrollIntoView();
  target?.focus({ preventScroll: true });
}

export function ReaderIndex({
  chapters,
  generating,
  children,
}: {
  chapters: ChapterOut[];
  generating: number | undefined;
  children: ReactNode;
}) {
  const [reading, setReading] = useState<number | null>(null);
  const contents = useRef<HTMLElement>(null);
  const chapterKeys = chapters.map((ch) => ch.seq).join(",");

  useEffect(() => {
    if (!chapterKeys) return;
    const sections = chapterKeys
      .split(",")
      .map(Number)
      .map((seq) => ({
        seq,
        element: document.getElementById("chapter-" + seq),
      }));
    // 章节在异步请求后才出现，此时浏览器可能已经完成了首次锚点定位。
    const hash = sections.find(({ seq }) => window.location.hash === "#chapter-" + seq);
    if (hash) jumpTo(hash.seq);
    let frame = 0;
    function readPosition() {
      frame = 0;
      const first = sections[0].element;
      if (!first) return;
      const top = Number.parseFloat(getComputedStyle(first).scrollMarginTop) || 0;
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let current = null;
      for (const { seq, element } of sections) {
        if (element && element.getBoundingClientRect().top <= top + 12) current = seq;
      }
      // 很短的末章可能共用同一个滚动终点，保留仍在视野内的点选目标。
      if (end && window.scrollY > 0) {
        const selected = sections.find(
          ({ element }) =>
            element &&
            element === document.activeElement &&
            element.getBoundingClientRect().top >= top - 2 &&
            element.getBoundingClientRect().top < window.innerHeight,
        );
        current = selected?.seq ?? sections[sections.length - 1].seq;
      }
      setReading(current);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(readPosition);
    }
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    for (const { element } of sections) if (element) observer?.observe(element);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", schedule);
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [chapterKeys]);

  useEffect(() => {
    const panel = contents.current;
    const link = panel?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!panel || !link || !link.offsetHeight || panel.querySelector("details[open]")) return;
    const y = link.offsetTop - panel.scrollTop;
    if (y < 0) panel.scrollTop += y;
    else if (y + link.offsetHeight > panel.clientHeight) {
      panel.scrollTop += y + link.offsetHeight - panel.clientHeight;
    }
  }, [reading]);

  return (
    <aside ref={contents} className="contents">
      <div className="reader-index">
        <h2>
          报告正文 <span>共 {chapters.length} 章</span>
        </h2>
        <nav aria-label="正文目录">
          {chapters.map((ch) => {
            const flag = ch.status === "失败" ? "待重试" : generating === ch.seq ? "生成中" : "";
            return (
              <a
                key={ch.id}
                className="index-line"
                href={`#chapter-${ch.seq}`}
                aria-current={reading === ch.seq ? "location" : undefined}
              >
                <span>{String(ch.seq).padStart(2, "0")}</span>
                {chapterLabel(ch.title)}
                {flag && <small className={ch.status === "失败" ? "retry" : ""}>{flag}</small>}
              </a>
            );
          })}
        </nav>
        <select
          aria-label="跳转章节"
          value={reading ?? ""}
          onChange={(e) => jumpTo(Number(e.target.value))}
        >
          <option value="" disabled>
            跳转章节
          </option>
          {chapters.map((ch) => (
            <option value={ch.seq} key={ch.id}>
              {chapterHeading(ch)}
              {ch.status === "失败" ? " · 待重试" : generating === ch.seq ? " · 生成中" : ""}
            </option>
          ))}
        </select>
      </div>
      {children}
    </aside>
  );
}
