import { useState } from "react";

import { ChapterContent } from "@/components/chapter-content";
import { Button, Card, ErrorBanner, StatusPill } from "@/components/ui";
import type { ChapterOut } from "@/lib/api/types";
import { chapterHeading } from "@/lib/content";

export function ChapterList({
  chapters,
  currentSeq,
  actionsDisabled,
  retrySeq,
  requestError,
  onRetry,
}: {
  chapters: ChapterOut[];
  currentSeq: number | null;
  actionsDisabled: boolean;
  retrySeq: number | null;
  requestError: { seq?: number; message: string } | null;
  onRetry: (seq: number) => void;
}) {
  const [confirmSeq, setConfirmSeq] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {chapters.map((ch) => {
        const isCurrent = ch.status === "生成中" && ch.seq === currentSeq;
        const isQueued = ch.status === "生成中" && ch.seq !== currentSeq;
        const pillStatus = isQueued ? "排队中" : ch.status;
        const retryingThis = retrySeq === ch.seq;
        const heading = chapterHeading(ch);

        return (
          <section
            key={ch.id}
            id={`chapter-${ch.seq}`}
            tabIndex={-1}
            aria-label={heading}
            className="reading-chapter"
          >
            <Card>
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 break-words text-xl font-semibold leading-snug sm:text-2xl">
                  {heading}
                </h3>
                <StatusPill status={pillStatus} />
              </div>

              {isCurrent ? (
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-warn)]">
                  {ch.content ? "正在重新生成本章，完成后会替换下方正文…" : "正在生成本章…"}
                </p>
              ) : null}
              {isQueued ? (
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">
                  已排入生成队列，前面章节完成后自动开始。
                </p>
              ) : null}
              {ch.status === "未开始" ? (
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">
                  尚未生成正文。
                </p>
              ) : null}

              {ch.status === "失败" ? (
                <div
                  role="alert"
                  className="mt-3 rounded-[var(--radius-card)] border border-red-200 bg-red-50 px-3 py-3 text-sm text-[var(--color-danger)]"
                >
                  <p className="leading-relaxed">
                    {ch.content
                      ? "本章重新生成失败，上一版正文仍保留在下方。"
                      : "本章生成失败，其余章节不受影响，可单独重试。"}
                  </p>
                  <div className="mt-2.5">
                    <Button
                      loading={retryingThis}
                      loadingText="正在提交…"
                      disabled={actionsDisabled}
                      onClick={() => onRetry(ch.seq)}
                    >
                      重试本章
                    </Button>
                  </div>
                </div>
              ) : null}

              {ch.content ? <ChapterContent content={ch.content} /> : null}

              {ch.status === "已完成" ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                  <span className="text-xs text-[var(--color-muted)]">
                    共 {(ch.content || "").length} 字
                  </span>
                  {confirmSeq === ch.seq ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs leading-relaxed text-[var(--color-warn)]">
                        演示将按同一模板重新生成本章，确定吗？
                      </span>
                      <Button
                        variant="danger"
                        loading={retryingThis}
                        loadingText="正在提交…"
                        disabled={actionsDisabled}
                        onClick={() => {
                          setConfirmSeq(null);
                          onRetry(ch.seq);
                        }}
                      >
                        确定重新生成
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={actionsDisabled}
                        onClick={() => setConfirmSeq(null)}
                      >
                        取消
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      disabled={actionsDisabled}
                      onClick={() => setConfirmSeq(ch.seq)}
                    >
                      重新生成本章
                    </Button>
                  )}
                </div>
              ) : null}
              {requestError?.seq === ch.seq && <ErrorBanner message={requestError.message} />}
            </Card>
          </section>
        );
      })}
    </div>
  );
}
