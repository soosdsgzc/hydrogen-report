import type { ChapterOut } from "./api/types";

export type ChapterSummary = {
  total: number;
  done: number;
  failed: number;
  pending: number;
  running: number;
  /** 顺序生成中的当前章（队列中章节也标成“生成中”，这里取序号最小者）。 */
  current: ChapterOut | null;
  isGenerating: boolean;
  allDone: boolean;
};

export function summarizeChapters(chapters: ChapterOut[]): ChapterSummary {
  const total = chapters.length;
  const done = chapters.filter((c) => c.status === "已完成").length;
  const failed = chapters.filter((c) => c.status === "失败").length;
  const pending = chapters.filter((c) => c.status === "未开始").length;
  const runningList = chapters.filter((c) => c.status === "生成中").sort((a, b) => a.seq - b.seq);
  const current = runningList[0] ?? null;
  return {
    total,
    done,
    failed,
    pending,
    running: runningList.length,
    current,
    isGenerating: runningList.length > 0,
    allDone: total > 0 && done === total,
  };
}

// 报告的“内容生成中”覆盖整个正文阶段。只有章节状态可以证明任务仍在运行。
export function bodyStatus(summary: Omit<ChapterSummary, "current"> | null) {
  if (!summary?.total) return "正文未完成";
  if (summary.isGenerating) return "正在生成";
  if (summary.failed) return "待重试";
  if (summary.allDone) return "已完成";
  if (summary.done + summary.pending !== summary.total) return "状态未知";
  return summary.done ? "待继续" : "待生成正文";
}
