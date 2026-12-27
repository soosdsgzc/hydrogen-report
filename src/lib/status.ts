/** 报告与章节的界面状态。 */

export type StatusBadge = {
  label: string;
  tone: "gray" | "blue" | "amber" | "green" | "red";
};

const MAP: Record<string, StatusBadge> = {
  待生成大纲: { label: "待生成大纲", tone: "gray" },
  大纲待确认: { label: "大纲待确认", tone: "blue" },
  内容生成中: { label: "生成中", tone: "amber" },
  内容已生成: { label: "已完成", tone: "green" },
  已优化: { label: "已优化", tone: "green" },
  正文未完成: { label: "正文未完成", tone: "gray" },
  待生成正文: { label: "待生成正文", tone: "blue" },
  待继续: { label: "待继续", tone: "blue" },
  待重试: { label: "待重试", tone: "red" },
  正在生成: { label: "正在生成", tone: "amber" },
  // 章节状态（本地状态：未开始 / 生成中 / 已完成 / 失败）+ 前端派生的排队态
  未开始: { label: "未开始", tone: "gray" },
  排队中: { label: "排队中", tone: "gray" },
  生成中: { label: "生成中", tone: "amber" },
  已完成: { label: "已完成", tone: "green" },
  失败: { label: "生成失败", tone: "red" },
};

export function statusBadge(status: string): StatusBadge {
  return MAP[status] ?? { label: "状态未知", tone: "gray" };
}

export const TONE_CLASSES: Record<StatusBadge["tone"], string> = {
  gray: "bg-gray-100 text-gray-600",
  blue: "bg-teal-50 text-teal-800",
  amber: "bg-amber-50 text-amber-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
};
