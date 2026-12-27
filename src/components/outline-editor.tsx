import { useEffect, useRef, useState, type ReactNode } from "react";
import type { OutlineChapter } from "@/lib/api/types";
import { chapterChanged } from "@/lib/outline";
import { Icon } from "./cover";

export function chapterLabel(title: string) {
  return title.replace(/^第[一二三四五六七八九十\d]+章[\s、.：:]*/, "") || "未命名章节";
}

export function OutlineEditor({
  chapters,
  original,
  errors,
  disabled = false,
  onChange,
  tools,
  children,
}: {
  chapters: OutlineChapter[];
  original: OutlineChapter[];
  errors: Record<string, string>;
  disabled?: boolean;
  onChange: (next: OutlineChapter[]) => void;
  tools?: ReactNode;
  children?: ReactNode;
}) {
  const [selected, setSelected] = useState(0);
  const [removed, setRemoved] = useState<{
    chapter: number;
    index: number;
    text: string;
    original: OutlineChapter[];
  } | null>(null);
  const dragging = useRef<number | null>(null);
  const current = Math.min(selected, chapters.length - 1);
  const chapter = chapters[current];

  useEffect(() => {
    const invalid = Object.keys(errors).find((k) => k.startsWith("title-"));
    if (!invalid) return;
    const index = Number(invalid.slice(6));
    let focusFrame = 0;
    const frame = requestAnimationFrame(() => {
      setSelected(index);
      focusFrame = requestAnimationFrame(() =>
        document.getElementById(`chapter-title-${index}`)?.focus(),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(focusFrame);
    };
  }, [errors]);

  if (!chapter) return <p role="alert">{errors._global || "大纲为空，请重新生成。"}</p>;
  const update = (change: Partial<OutlineChapter>) =>
    onChange(chapters.map((ch, i) => (i === current ? { ...ch, ...change } : ch)));
  const subs = chapter.subtitles;

  function undoRemoval() {
    if (!removed || disabled || removed.original !== original) return;
    const { chapter: index, text } = removed;
    const subtitles = [...chapters[index].subtitles];
    const position = Math.min(removed.index, subtitles.length);
    subtitles.splice(position, 0, text);
    onChange(chapters.map((ch, i) => (i === index ? { ...ch, subtitles } : ch)));
    setSelected(index);
    setRemoved(null);
    requestAnimationFrame(() => document.getElementById(`subtitle-${index}-${position}`)?.focus());
  }

  function move(from: number, to: number) {
    if (disabled || from === to || to < 0 || to >= subs.length) return;
    const result = [...subs];
    result.splice(to, 0, ...result.splice(from, 1));
    update({ subtitles: result });
    requestAnimationFrame(() => document.getElementById(`subtitle-${current}-${to}`)?.focus());
  }

  return (
    <div className="spread">
      <aside className="contents">
        <h2>
          报告大纲 <span>共 {chapters.length} 章</span>
        </h2>
        <select
          aria-label="选择章节"
          value={current}
          onChange={(e) => setSelected(Number(e.target.value))}
        >
          {chapters.map((ch, i) => (
            <option key={i} value={i}>
              {i + 1}. {chapterLabel(ch.title)}
              {chapterChanged(ch, original[i]) ? " · 未保存" : ""}
            </option>
          ))}
        </select>
        <nav aria-label="大纲章节">
          {chapters.map((ch, i) => (
            <section key={i} aria-label={`第 ${i + 1} 章`}>
              <button
                className="index-line"
                aria-current={current === i ? "true" : undefined}
                onClick={() => setSelected(i)}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                <span className={errors[`title-${i}`] ? "text-red-700" : ""}>
                  {chapterLabel(ch.title)}
                </span>
                {chapterChanged(ch, original[i]) && (
                  <span
                    className="changed"
                    aria-label="本章有未保存的修改"
                    title="本章有未保存的修改"
                  />
                )}
              </button>
            </section>
          ))}
        </nav>
      </aside>
      <div className="editor">
        {errors._global && <p role="alert">{errors._global}</p>}
        {chapters.map((ch, i) => {
          const error = errors[`title-${i}`];
          const id = `chapter-title-${i}`;
          return (
            <div key={i} hidden={current !== i}>
              <div className="editor-head">
                <label className="chapter-name">
                  <span aria-hidden>
                    第{"一二三四五六七八九"[i]}章　{chapterLabel(ch.title)} <Icon name="pencil" />
                  </span>
                  <input
                    id={id}
                    aria-label={`第 ${i + 1} 章标题`}
                    value={ch.title}
                    maxLength={100}
                    placeholder="章标题"
                    disabled={disabled}
                    aria-invalid={!!error}
                    aria-describedby={error ? id + "-error" : undefined}
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </label>
                {i === current && tools}
              </div>
              {error && (
                <p role="alert" id={id + "-error"} className="text-red-700">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <ol key={current}>
          {subs.map((subtitle, i) => {
            const label = `第 ${current + 1} 章第 ${i + 1} 个子标题`;
            return (
              <li
                key={i}
                className="sub-row"
                onDragOver={(e) => {
                  if (dragging.current !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging.current !== null) move(dragging.current, i);
                  dragging.current = null;
                }}
              >
                <span
                  className="grip"
                  title="拖动排序"
                  aria-hidden
                  draggable={!disabled}
                  onDragStart={(e) => {
                    dragging.current = i;
                    e.dataTransfer.setData("text/plain", String(i));
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    dragging.current = null;
                  }}
                />
                <span className="sub-number">
                  {current + 1}.{i + 1}
                </span>
                <textarea
                  rows={1}
                  id={`subtitle-${current}-${i}`}
                  aria-label={label}
                  value={subtitle}
                  placeholder={`子标题 ${i + 1}`}
                  disabled={disabled}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
                    if (
                      e.altKey &&
                      !e.nativeEvent.isComposing &&
                      (e.key === "ArrowUp" || e.key === "ArrowDown")
                    ) {
                      e.preventDefault();
                      move(i, i + (e.key === "ArrowUp" ? -1 : 1));
                    }
                  }}
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  onChange={(e) =>
                    update({
                      subtitles: subs.map((s, j) =>
                        j === i ? e.target.value.replace(/[\r\n]+/g, " ") : s,
                      ),
                    })
                  }
                />
                <div className="reorder">
                  <button
                    disabled={disabled || i === 0}
                    aria-label={label + "上移"}
                    onClick={() => move(i, i - 1)}
                  >
                    <Icon name="up" />
                  </button>
                  <button
                    disabled={disabled || i === subs.length - 1}
                    aria-label={label + "下移"}
                    onClick={() => move(i, i + 1)}
                  >
                    <Icon name="down" />
                  </button>
                </div>
                <button
                  className="remove"
                  disabled={disabled}
                  aria-label={"删除" + label}
                  onClick={() => {
                    setRemoved({ chapter: current, index: i, text: subtitle, original });
                    update({ subtitles: subs.filter((_, j) => i !== j) });
                  }}
                >
                  <Icon name="minus" />
                </button>
              </li>
            );
          })}
        </ol>
        {!subs.length && (
          <p className="text-sm text-[var(--color-muted)]">还没有子标题，可点击下方添加。</p>
        )}
        <button
          className="add"
          disabled={disabled}
          onClick={() => {
            update({ subtitles: [...subs, ""] });
            requestAnimationFrame(() =>
              document.getElementById(`subtitle-${current}-${subs.length}`)?.focus(),
            );
          }}
        >
          + 添加子标题
        </button>
        {removed && removed.original === original && (
          <div className="undo-removal" role="status">
            <span>已删除第 {removed.chapter + 1} 章的一个子标题</span>
            <button disabled={disabled} onClick={undoRemoval}>
              撤销删除
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
