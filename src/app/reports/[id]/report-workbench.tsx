import { useCallback, useEffect, useRef, useState } from "react";
import { Cover, Icon } from "@/components/cover";

import { ChapterList } from "@/components/chapter-list";
import { OutlineEditor } from "@/components/outline-editor";
import { ReaderIndex } from "@/components/reader-index";
import { WaitNote } from "@/components/wait-note";
import { Button, ButtonLink, Card, ErrorBanner, StatusPill } from "@/components/ui";
import { isAbortError, reportsApi } from "@/lib/api";
import { isAppError, type AppError } from "@/lib/api/client";
import type { OutlineChapter, OutlineStreamDone, ProjectInfo, ReportDetail } from "@/lib/api/types";
import { consumeAutoStart } from "@/lib/autostart";
import { bodyStatus, summarizeChapters } from "@/lib/chapter-progress";
import { chapterHeading } from "@/lib/content";
import { triggerBrowserDownload } from "@/lib/download";
import { chapterChanged, cleanChapters, cloneChapters, validateChapters } from "@/lib/outline";

type LoadState = "loading" | "ready" | "error" | "not_found";
type GenState = "idle" | "streaming" | "error" | "disconnected";
type SaveState = "idle" | "saving" | "saved" | "error";
type StartingTarget = "all" | number | null;

const CONFIRMED_STATUSES = ["内容生成中", "内容已生成", "已优化"];
const INFO_FIELDS: { key: keyof ProjectInfo; label: string }[] = [
  { key: "project_name", label: "项目名称" },
  { key: "client", label: "客户" },
  { key: "tech_route", label: "技术路线" },
  { key: "scale", label: "规模" },
  { key: "location", label: "地点" },
];
const GENERIC_ERROR: AppError = {
  code: "internal_error",
  message: "生成失败",
  userMessage: "生成失败，请稍后再试",
  retryable: true,
};

function ReadOnlyOutline({ chapters }: { chapters: OutlineChapter[] }) {
  return (
    <ol className="mt-4 flex flex-col gap-3">
      {chapters.map((ch, i) => (
        <li
          key={i}
          className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-3"
        >
          <p className="break-words text-sm font-medium">
            {i + 1}. {ch.title}
          </p>
          {ch.subtitles.length > 0 ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm leading-relaxed text-[var(--color-muted)]">
              {ch.subtitles.map((s, j) => (
                <li key={j} className="break-words">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-[var(--color-muted)]">（无子标题）</p>
          )}
        </li>
      ))}
    </ol>
  );
}

export default function ReportWorkbench({ reportId }: { reportId: string }) {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<AppError | null>(null);
  const [report, setReport] = useState<ReportDetail | null>(null);

  const [chapters, setChapters] = useState<OutlineChapter[]>([]);
  const dirty =
    !!report?.outline && chapters.some((ch, i) => chapterChanged(ch, report.outline?.chapters[i]));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<AppError | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<AppError | null>(null);

  const [genState, setGenState] = useState<GenState>("idle");
  const [genError, setGenError] = useState<AppError | null>(null);
  const [streamText, setStreamText] = useState("");
  const [qualityNotes, setQualityNotes] = useState<string[]>([]);
  const [regenerateConfirm, setRegenerateConfirm] = useState(false);

  const [startingTarget, setStartingTarget] = useState<StartingTarget>(null);
  const [generateError, setGenerateError] = useState<{ seq?: number; message: string } | null>(
    null,
  );
  const [pollError, setPollError] = useState<AppError | null>(null);
  const [pollNonce, setPollNonce] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<AppError | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const generatingRef = useRef(false);
  const startingRef = useRef(false);
  const streamBufferRef = useRef("");
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamBoxRef = useRef<HTMLPreElement | null>(null);

  const chapterSummary = report ? summarizeChapters(report.chapters) : null;
  const isChapterGenerating = chapterSummary?.isGenerating ?? false;

  const startStream = useCallback(() => {
    if (!reportId || generatingRef.current) return;
    generatingRef.current = true;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    streamBufferRef.current = "";
    if (flushTimerRef.current !== null) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    setGenState("streaming");
    setGenError(null);
    setStreamText("");
    setQualityNotes([]);
    setRegenerateConfirm(false);
    setConfirmError(null);
    setSaveError(null);

    const finish = (): boolean => {
      if (abortRef.current !== ctrl) return false;
      generatingRef.current = false;
      abortRef.current = null;
      if (flushTimerRef.current !== null) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      return true;
    };

    reportsApi
      .generateOutlineStream(reportId, {
        signal: ctrl.signal,
        onChunk: (text) => {
          streamBufferRef.current += text;
          if (flushTimerRef.current === null) {
            flushTimerRef.current = setTimeout(() => {
              flushTimerRef.current = null;
              setStreamText(streamBufferRef.current);
            }, 40);
          }
        },
      })
      .then((payload: OutlineStreamDone) => {
        if (!finish()) return;
        const nextChapters = cloneChapters(payload.outline.chapters);
        setStreamText(streamBufferRef.current);
        setChapters(nextChapters);
        setFieldErrors({});
        setSaveState("idle");
        setQualityNotes(payload.quality_notes);
        setReport((prev) =>
          prev
            ? {
                ...prev,
                name: payload.report.name || prev.name,
                status: payload.report.status || "大纲待确认",
                outline: { chapters: nextChapters },
                outline_edited: false,
              }
            : prev,
        );
        setGenState("idle");
      })
      .catch((err: unknown) => {
        if (!finish()) return;
        if (isAbortError(err)) {
          setGenState("idle");
          return;
        }
        const appErr = isAppError(err) ? err : GENERIC_ERROR;
        setStreamText("");
        setGenError(appErr);
        setGenState(
          appErr.code === "stream_disconnected" || appErr.code === "stream_timeout"
            ? "disconnected"
            : "error",
        );
      });
  }, [reportId]);

  const load = useCallback(() => {
    if (!reportId) return;
    reportsApi
      .get(reportId)
      .then((detail) => {
        setReport(detail);
        setChapters(detail.outline ? cloneChapters(detail.outline.chapters) : []);
        setFieldErrors({});
        setSaveState("idle");
        setSaveError(null);
        setConfirmError(null);
        setGenerateError(null);
        setPollError(null);
        setExportError(null);
        setExportMessage(null);
        setLoadState("ready");
        if (!detail.outline && detail.status === "待生成大纲" && consumeAutoStart(detail.id)) {
          startStream();
        }
      })
      .catch((err: unknown) => {
        const appErr = isAppError(err) ? err : GENERIC_ERROR;
        if (appErr.code === "not_found") {
          setReport(null);
          setLoadState("not_found");
          return;
        }
        setLoadError(appErr);
        setLoadState("error");
      });
  }, [reportId, startStream]);

  useEffect(() => {
    load();
  }, [load]);

  // 逐章生成轮询：依据本地任务更新进度；页面不可见时暂停，完成后自动停止
  useEffect(() => {
    if (!reportId || !isChapterGenerating) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let failures = 0;

    function arm(ms: number) {
      if (cancelled || document.hidden) return;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(tick, ms);
    }

    async function tick() {
      if (cancelled) return;
      if (inFlight) {
        arm(500);
        return;
      }
      if (document.hidden) return;
      inFlight = true;
      try {
        const detail = await reportsApi.get(reportId);
        if (cancelled) return;
        failures = 0;
        setPollError(null);
        setReport(detail);
        if (summarizeChapters(detail.chapters).isGenerating) arm(250);
      } catch (err: unknown) {
        if (cancelled) return;
        const appErr = isAppError(err) ? err : GENERIC_ERROR;
        setPollError(appErr);
        failures = Math.min(failures + 1, 3);
        arm(failures === 1 ? 5000 : failures === 2 ? 8000 : 12000);
      } finally {
        inFlight = false;
      }
    }

    function onVisible() {
      if (document.hidden && timer !== null) clearTimeout(timer);
      else if (!inFlight) arm(0);
    }

    document.addEventListener("visibilitychange", onVisible);
    arm(pollNonce > 0 ? 0 : 250);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pollNonce, reportId, isChapterGenerating]);

  const startChapters = useCallback(
    async (seq?: number) => {
      if (!reportId || startingRef.current) return;
      startingRef.current = true;
      setStartingTarget(seq ?? "all");
      setGenerateError(null);
      setPollError(null);
      setExportError(null);
      setExportMessage(null);
      try {
        const task = await reportsApi.generateChapters(reportId, seq);
        if (task.seqs.length === 0) {
          load();
          return;
        }
        const targets = new Set(task.seqs);
        setReport((prev) => {
          if (!prev) return prev;
          const nextChapters = prev.chapters.map((ch) =>
            targets.has(ch.seq) ? { ...ch, status: "生成中", failure_reason: null } : ch,
          );
          const status =
            prev.status === "内容已生成" || prev.status === "已优化" ? "内容生成中" : prev.status;
          return { ...prev, chapters: nextChapters, status };
        });
      } catch (err) {
        const appErr = isAppError(err) ? err : GENERIC_ERROR;
        setGenerateError({ seq, message: appErr.userMessage });
        if (appErr.code === "generation_running" || appErr.code === "outline_missing") {
          load();
        }
      } finally {
        startingRef.current = false;
        setStartingTarget(null);
      }
    },
    [load, reportId],
  );

  const onExport = useCallback(async () => {
    if (!report || exporting) return;
    setExporting(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const { blob, filename } = await reportsApi.exportDocx(report.id);
      triggerBrowserDownload(blob, filename);
      setExportMessage(`已开始下载：${filename}`);
    } catch (err) {
      const appErr = isAppError(err) ? err : GENERIC_ERROR;
      setExportError(appErr);
    } finally {
      setExporting(false);
    }
  }, [exporting, report]);

  function onManualRefresh() {
    setPollError(null);
    setPollNonce((n) => n + 1);
  }

  // 页面卸载时中止流式请求与待执行的刷新
  useEffect(() => {
    return () => {
      generatingRef.current = false;
      const ctrl = abortRef.current;
      abortRef.current = null;
      ctrl?.abort();
      if (flushTimerRef.current !== null) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, []);

  // 流式文本：只有用户停留在底部时才自动滚动
  useEffect(() => {
    if (genState !== "streaming") return;
    const el = streamBoxRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
      el.scrollTop = el.scrollHeight;
    }
  }, [streamText, genState]);

  // 有未保存修改时，刷新/关闭页面前弹出浏览器确认
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function handleChaptersChange(next: OutlineChapter[]) {
    setChapters(next);
    setSaveState("idle");
    setSaveError(null);
    setConfirmError(null);
    setFieldErrors({});
  }

  const saveEdits = useCallback(async (): Promise<ReportDetail | null> => {
    if (!report) return null;
    const errors = validateChapters(chapters);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSaveState("idle");
      return null;
    }
    const cleaned = cleanChapters(chapters);
    setSaveState("saving");
    setSaveError(null);
    setFieldErrors({});
    try {
      const updated = await reportsApi.updateOutline(report.id, { chapters: cleaned });
      setReport(updated);
      setChapters(updated.outline ? cloneChapters(updated.outline.chapters) : cleaned);
      setSaveState("saved");
      return updated;
    } catch (err) {
      const appErr = isAppError(err) ? err : GENERIC_ERROR;
      setSaveError(appErr);
      setSaveState("error");
      return null;
    }
  }, [chapters, report]);

  const onConfirm = useCallback(async () => {
    if (!report || confirming) return;
    setConfirmError(null);
    if (dirty) {
      const saved = await saveEdits();
      if (!saved) return;
    }
    setConfirming(true);
    try {
      const updated = await reportsApi.confirmOutline(report.id);
      setReport(updated);
      setChapters(updated.outline ? cloneChapters(updated.outline.chapters) : []);
      setFieldErrors({});
      setSaveState("idle");
      void startChapters();
    } catch (err) {
      const appErr = isAppError(err) ? err : GENERIC_ERROR;
      setConfirmError(appErr);
      if (appErr.code === "already_confirmed") void load();
    } finally {
      setConfirming(false);
    }
  }, [confirming, dirty, load, report, saveEdits, startChapters]);

  function onBackClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (dirty && !window.confirm("有未保存的大纲修改，确定离开吗？")) {
      e.preventDefault();
    }
  }

  function onRefreshStatus() {
    setGenState("idle");
    setGenError(null);
    setStreamText("");
    setLoadState("loading");
    load();
  }

  const isConfirmed = report
    ? report.chapters.length > 0 || CONFIRMED_STATUSES.includes(report.status)
    : false;
  const hasOutline = Boolean(report?.outline && report.outline.chapters.length > 0);
  const canEdit = Boolean(
    report && report.outline && !isConfirmed && report.status === "大纲待确认",
  );
  const showStreaming = genState === "streaming";
  const busy = showStreaming || confirming || saveState === "saving";
  const chapterBusy = isChapterGenerating || startingTarget !== null;
  const shownLoadState: LoadState = reportId ? loadState : "not_found";

  return (
    <main className="workbench">
      <Cover
        eyebrow="氢能项目可行性研究 · 示例报告"
        title={report?.project_info.project_name || report?.name || "报告工作台"}
        info={report?.project_info}
        onBack={onBackClick}
        tools={
          report &&
          (canEdit && !showStreaming ? (
            <>
              <span className="save-indicator" role="status">
                <Icon name="cloud" />
                {saveState === "saving" ? "保存中" : dirty ? "未保存" : "已保存"}
              </span>
              <span className="seal" aria-hidden>
                研
              </span>
            </>
          ) : (
            <StatusPill
              status={
                showStreaming
                  ? "正在生成"
                  : report.status === "内容生成中"
                    ? bodyStatus(chapterSummary)
                    : report.status
              }
            />
          ))
        }
      />
      <div className="wrap work">
        {shownLoadState === "loading" ? (
          <Card>
            <p className="text-sm text-[var(--color-muted)]" role="status">
              正在加载报告…
            </p>
          </Card>
        ) : null}

        {shownLoadState === "not_found" ? (
          <Card>
            <p className="font-medium">没有找到这份报告</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
              演示报告只在当前标签页保留。你可以重新打开内置示例。
            </p>
            <div className="mt-4">
              <ButtonLink href="/reports" variant="ghost">
                返回我的报告
              </ButtonLink>
            </div>
          </Card>
        ) : null}

        {shownLoadState === "error" && loadError ? (
          <ErrorBanner
            message={loadError.userMessage}
            onRetry={() => {
              setLoadState("loading");
              load();
            }}
          />
        ) : null}

        {shownLoadState === "ready" && report ? (
          <div className="flex flex-col gap-5">
            <section aria-label="报告工作区" className="flex flex-col gap-4">
              {qualityNotes.length > 0 && !showStreaming ? (
                <div className="rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">生成质量提示（可忽略，也可在下方自行调整）</p>
                    <button
                      type="button"
                      onClick={() => setQualityNotes([])}
                      className="min-h-11 shrink-0 rounded-[var(--radius-card)] px-2 text-xs underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                    >
                      知道了
                    </button>
                  </div>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                    {qualityNotes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {showStreaming ? (
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium" role="status" aria-live="polite">
                      正在生成大纲…
                    </p>
                    <span className="shrink-0 text-xs text-[var(--color-muted)]">
                      已接收 {streamText.length} 字
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                    大纲会边生成边显示，完成后可逐章编辑并确认。请保持页面打开。
                  </p>
                  {!streamText && <WaitNote>正在等待首段大纲，请勿重复提交。</WaitNote>}
                  <pre
                    ref={streamBoxRef}
                    data-testid="outline-stream"
                    className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm leading-relaxed"
                  >
                    {streamText || "正在准备示例大纲…"}
                  </pre>
                </Card>
              ) : null}

              {!showStreaming && !hasOutline ? (
                genState === "error" || genState === "disconnected" ? (
                  <Card>
                    <h3 className="font-medium">大纲生成没有完成</h3>
                    <p
                      className="mt-1 text-sm leading-relaxed text-[var(--color-danger)]"
                      role="alert"
                    >
                      {genError?.userMessage ?? "生成失败，请稍后再试"}
                    </p>
                    {genState === "disconnected" ? (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                        请刷新查看大纲，再决定是否重新生成。
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                      {genState === "disconnected" ? (
                        <Button variant="ghost" onClick={onRefreshStatus}>
                          刷新状态
                        </Button>
                      ) : null}
                      <Button onClick={startStream} disabled={busy}>
                        重新生成大纲
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <Card>
                    <h3 className="font-medium">还没有大纲</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
                      根据需求描述与项目信息，生成固定的九章可研报告大纲。生成过程会实时显示文字，完成后可以编辑章标题、增删和排序子标题。
                    </p>
                    <div className="mt-4">
                      <Button onClick={startStream} disabled={busy}>
                        生成九章大纲
                      </Button>
                    </div>
                  </Card>
                )
              ) : null}

              {!showStreaming && hasOutline && isConfirmed && report.outline ? (
                <div className="spread reader">
                  <ReaderIndex chapters={report.chapters} generating={chapterSummary?.current?.seq}>
                    <div className="outline-preview">
                      <h3>大纲已确认</h3>
                      <details className="confirmed-outline">
                        <summary>查看已确认大纲（九章）</summary>
                        <ReadOnlyOutline chapters={report.outline.chapters} />
                      </details>
                    </div>
                  </ReaderIndex>

                  <div className="min-w-0 flex flex-col gap-3">
                    {chapterSummary ? (
                      chapterSummary.isGenerating ? (
                        <Card className="chapter-overview">
                          <div role="status" aria-live="polite">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-medium">正在生成正文…</p>
                              <span className="shrink-0 text-xs text-[var(--color-muted)]">
                                已完成 {chapterSummary.done} / {chapterSummary.total} 章
                              </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed">
                              {chapterSummary.current
                                ? `正在生成：${chapterHeading(chapterSummary.current)}（已完成 ${chapterSummary.done}/${chapterSummary.total}）`
                                : "正在生成正文，请稍候…"}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                              可在本标签页返回「我的报告」查看进度。关闭标签页后，演示会重置。
                            </p>
                          </div>
                          <div
                            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface)]"
                            role="progressbar"
                            aria-label="正文生成进度"
                            aria-valuemin={0}
                            aria-valuemax={chapterSummary.total}
                            aria-valuenow={chapterSummary.done}
                          >
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)] transition-[width]"
                              style={{
                                width: `${
                                  chapterSummary.total > 0
                                    ? (chapterSummary.done / chapterSummary.total) * 100
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                          {chapterSummary.failed > 0 ? (
                            <p className="mt-2 text-xs leading-relaxed text-[var(--color-warn)]">
                              已有 {chapterSummary.failed}{" "}
                              章失败，其余章节会继续生成，结束后可单独重试。
                            </p>
                          ) : null}
                          {!pollError && (
                            <WaitNote key={chapterSummary.current?.seq} after={60}>
                              本章进度暂未变化，可以稍后回来查看。
                              <button type="button" onClick={onManualRefresh}>
                                刷新进度
                              </button>
                            </WaitNote>
                          )}
                        </Card>
                      ) : chapterSummary.allDone ? (
                        <Card className="chapter-overview">
                          <div className="flex flex-col gap-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-medium">九章正文已生成</p>
                                <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
                                  共{" "}
                                  {report.chapters
                                    .reduce((n, ch) => n + (ch.content?.length ?? 0), 0)
                                    .toLocaleString("zh-CN")}{" "}
                                  字
                                </p>
                              </div>
                              <Button
                                onClick={() => void onExport()}
                                loading={exporting}
                                loadingText="正在导出…"
                                disabled={exporting}
                              >
                                <Icon name="download" />
                                导出 Word
                              </Button>
                            </div>
                            {exportError ? <ErrorBanner message={exportError.userMessage} /> : null}
                            {exportMessage ? (
                              <p
                                role="status"
                                className="text-sm leading-relaxed text-[var(--color-success)]"
                              >
                                {exportMessage}
                              </p>
                            ) : null}
                          </div>
                        </Card>
                      ) : (
                        <Card className="chapter-overview">
                          <div className="flex flex-col gap-3">
                            <div>
                              <p className="font-medium">
                                {chapterSummary.done === 0 && chapterSummary.failed === 0
                                  ? "尚未生成正文"
                                  : chapterSummary.failed
                                    ? "正文生成未全部完成"
                                    : `已完成 ${chapterSummary.done} / ${chapterSummary.total} 章`}
                              </p>
                              <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
                                {chapterSummary.done === 0 && chapterSummary.failed === 0
                                  ? "大纲已确认。开始生成后，可以离开本页，稍后回来查看进度。"
                                  : chapterSummary.failed
                                    ? `已完成 ${chapterSummary.done} 章，失败 ${chapterSummary.failed} 章，未开始 ${chapterSummary.pending} 章。可以单独重试失败章节。`
                                    : "只生成剩余章节，已完成的内容会保留。"}
                              </p>
                            </div>
                            {generateError && !generateError.seq ? (
                              <ErrorBanner message={generateError.message} />
                            ) : null}
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                onClick={() => void startChapters()}
                                loading={startingTarget === "all"}
                                loadingText="正在提交…"
                                disabled={isChapterGenerating || startingTarget !== null}
                              >
                                {chapterSummary.done === 0 && chapterSummary.failed === 0
                                  ? "开始生成九章正文"
                                  : chapterSummary.pending > 0
                                    ? `继续生成剩余 ${chapterSummary.pending + chapterSummary.failed} 章`
                                    : `重试失败章节（${chapterSummary.failed} 章）`}
                              </Button>
                              {chapterSummary.failed > 0 && (
                                <a
                                  className="failed-link"
                                  href={`#chapter-${report.chapters.find((ch) => ch.status === "失败")?.seq}`}
                                >
                                  查看失败章节 <Icon name="down" />
                                </a>
                              )}
                            </div>
                          </div>
                        </Card>
                      )
                    ) : null}

                    {pollError ? (
                      <div
                        role="status"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                      >
                        <span>状态刷新失败，将自动重试。</span>
                        <Button variant="ghost" onClick={onManualRefresh}>
                          立即刷新
                        </Button>
                      </div>
                    ) : null}

                    {report.chapters.length > 0 ? (
                      <ChapterList
                        chapters={report.chapters}
                        currentSeq={chapterSummary?.current?.seq ?? null}
                        actionsDisabled={chapterBusy}
                        retrySeq={typeof startingTarget === "number" ? startingTarget : null}
                        requestError={generateError}
                        onRetry={(seq) => void startChapters(seq)}
                      />
                    ) : null}
                  </div>
                </div>
              ) : null}

              {!showStreaming && hasOutline && !isConfirmed && report.outline ? (
                canEdit ? (
                  <>
                    {genState === "error" || genState === "disconnected" ? (
                      <div
                        role="alert"
                        className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--color-danger)]"
                      >
                        <p>{genError?.userMessage ?? "重新生成失败，当前大纲保持不变。"}</p>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">
                          当前大纲仍保留，可继续编辑，或稍后再试一次。
                        </p>
                        {genState === "disconnected" ? (
                          <Button variant="ghost" className="mt-3" onClick={onRefreshStatus}>
                            刷新状态
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {saveError ? (
                      <ErrorBanner
                        message={saveError.userMessage}
                        onRetry={() => void saveEdits()}
                      />
                    ) : null}
                    {confirmError ? <ErrorBanner message={confirmError.userMessage} /> : null}

                    <OutlineEditor
                      chapters={chapters}
                      original={report.outline.chapters}
                      errors={fieldErrors}
                      disabled={busy}
                      onChange={handleChaptersChange}
                      tools={
                        !regenerateConfirm && (
                          <button
                            className="regenerate"
                            disabled={busy}
                            onClick={() => setRegenerateConfirm(true)}
                          >
                            <Icon name="refresh" />
                            重新生成大纲
                          </button>
                        )
                      }
                    >
                      <div className="decisions">
                        {regenerateConfirm ? (
                          <div className="confirm-panel">
                            <p>重新生成会覆盖当前大纲{dirty ? "和未保存的修改" : ""}，确定吗？</p>
                            <p className="mt-1 text-sm">将恢复九章示例模板，替换原大纲。</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button variant="danger" disabled={busy} onClick={startStream}>
                                确定重新生成
                              </Button>
                              <Button
                                variant="ghost"
                                disabled={busy}
                                onClick={() => setRegenerateConfirm(false)}
                              >
                                取消
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="decision-note" role="status">
                              {dirty
                                ? "有未保存的修改，确认前会自动保存"
                                : saveState === "saved"
                                  ? "修改已保存"
                                  : "确认后将锁定大纲，逐章生成正文"}
                            </p>
                            <div className="actions">
                              <Button
                                variant="ghost"
                                disabled={!dirty || busy}
                                className={!dirty ? "clean-save" : ""}
                                loading={saveState === "saving"}
                                loadingText="正在保存…"
                                onClick={() => void saveEdits()}
                              >
                                保存修改
                              </Button>
                              <Button
                                className="cta"
                                disabled={busy}
                                loading={confirming}
                                loadingText="正在确认…"
                                onClick={() => void onConfirm()}
                              >
                                确认大纲并生成正文 <Icon name="next" />
                              </Button>
                            </div>
                          </>
                        )}
                      </div>
                    </OutlineEditor>
                  </>
                ) : (
                  <Card>
                    <p className="text-sm leading-relaxed text-[var(--color-muted)]">
                      当前报告状态未知，仅展示已有大纲，暂不能编辑。请刷新页面后再试。
                    </p>
                    <ReadOnlyOutline chapters={report.outline.chapters} />
                  </Card>
                )
              ) : null}
            </section>
            <details className="project-details">
              <summary>
                <Icon name="book" />
                项目信息与需求描述
                <Icon name="down" />
              </summary>
              <div className="flex flex-wrap items-center gap-4 my-4">
                <h2 className="font-semibold break-words">{report.name}</h2>
                {canEdit && !showStreaming && <StatusPill status={report.status} />}
                <span>创建于 {report.created_at.slice(0, 10)}</span>
              </div>
              <dl>
                {INFO_FIELDS.filter(({ key }) => key === "client" || !report.project_info[key]).map(
                  ({ key, label }) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{report.project_info[key] || "待补充"}</dd>
                    </div>
                  ),
                )}
              </dl>
              <p className="mt-5 whitespace-pre-wrap break-words">{report.requirement_text}</p>
            </details>
          </div>
        ) : null}
      </div>
    </main>
  );
}
