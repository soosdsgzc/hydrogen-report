import { useEffect, useEffectEvent, useRef, useState } from "react";
import { reportsApi } from "@/lib/api";
import type { ReportOut } from "@/lib/api/types";
import { summarizeChapters, type ChapterSummary } from "@/lib/chapter-progress";

export type Progress = Omit<ChapterSummary, "current"> & {
  currentSeq?: number;
  states: string[];
};
export type OnReportChange = (report: ReportOut) => void;

// 列表接口只返回报告所处的阶段。进入视口再核对章节，首页不保留正文。
export function useReportProgress(report: ReportOut | undefined, onChange: OnReportChange) {
  const marker = useRef<HTMLSpanElement>(null);
  const [result, setResult] = useState<{
    id: string;
    progress: Progress | null;
    error: boolean;
  } | null>(null);
  const [retry, setRetry] = useState(0);
  const update = useEffectEvent(onChange);

  useEffect(() => {
    if (!report || report.status !== "内容生成中") return;
    const { id, status } = report;
    let cancelled = false;
    let visible = false;
    let loading = false;
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function check() {
      if (cancelled || loading || finished || !visible || document.hidden) return;
      loading = true;
      try {
        const detail = await reportsApi.get(id);
        if (cancelled) return;
        if (detail.status !== status) {
          finished = true;
          const { name, project_info, created_at, updated_at } = detail;
          update({ id, status: detail.status, name, project_info, created_at, updated_at });
          return;
        }
        const { current, ...counts } = summarizeChapters(detail.chapters);
        const states = detail.chapters.map((ch) => ch.status);
        setResult({ id, progress: { ...counts, states, currentSeq: current?.seq }, error: false });
        finished = !counts.isGenerating;
        if (!finished && visible && !document.hidden) timer = setTimeout(check, 350);
      } catch {
        if (cancelled) return;
        setResult({ id, progress: null, error: true });
      } finally {
        loading = false;
      }
    }
    function syncVisibility(inView: boolean) {
      visible = inView;
      clearTimeout(timer);
      if (visible) void check();
    }
    const observer =
      typeof IntersectionObserver !== "undefined" && marker.current
        ? new IntersectionObserver(([entry]) => syncVisibility(entry.isIntersecting))
        : null;
    if (observer && marker.current) observer.observe(marker.current);
    else syncVisibility(true);
    // 切回标签页时父组件会重取清单，新的 report 对象触发重新核对。
    function pause() {
      if (document.hidden) clearTimeout(timer);
    }
    document.addEventListener("visibilitychange", pause);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", pause);
    };
  }, [report, retry]);

  const current = report?.status === "内容生成中" && result?.id === report.id ? result : null;
  return {
    marker,
    progress: current?.progress ?? null,
    error: !!current?.error,
    refresh: () => {
      setResult(null);
      setRetry((n) => n + 1);
    },
  };
}
