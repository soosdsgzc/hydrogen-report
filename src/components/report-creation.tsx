import { useState } from "react";
import { Icon } from "@/components/cover";
import { useRouter } from "@/navigation";

import { Button, ButtonLink } from "@/components/ui";
import { reportsApi } from "@/lib/api";
import type { AppError } from "@/lib/api/client";
import type { ProjectInfo, ReportOut } from "@/lib/api/types";
import { requestAutoStart } from "@/lib/autostart";

const MIN_LENGTH = 10;
export const MAX_LENGTH = 2000;

const INFO_FIELDS: { key: keyof ProjectInfo; label: string }[] = [
  { key: "project_name", label: "项目名称" },
  { key: "client", label: "客户" },
  { key: "tech_route", label: "技术路线" },
  { key: "scale", label: "规模" },
  { key: "location", label: "地点" },
];

export function useReportCreation() {
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<ReportOut | null>(null);

  async function createReport() {
    if (submitting || created) return;
    const value = text.trim();
    if (value.length < MIN_LENGTH) {
      setFieldError(`请至少写 ${MIN_LENGTH} 个字描述项目需求（当前 ${value.length} 字）`);
      return;
    }
    if (value.length > MAX_LENGTH) {
      setFieldError(`需求描述最多 ${MAX_LENGTH} 个字`);
      return;
    }
    setFieldError(null);
    setError(null);
    setSubmitting(true);
    try {
      const report = await reportsApi.create(value);
      setCreated(report);
    } catch (err) {
      const appErr = err as AppError;
      if (appErr.code === "invalid_input") {
        setFieldError(appErr.userMessage);
        return;
      }
      setError(appErr);
    } finally {
      setSubmitting(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void createReport();
  }

  return {
    text,
    setText,
    fieldError,
    setFieldError,
    error,
    submitting,
    created,
    createReport,
    onSubmit,
  };
}

export function ProjectReview({
  created,
  text,
  onLeave,
}: {
  created: ReportOut;
  text: string;
  onLeave?: () => void;
}) {
  const router = useRouter();
  function onConfirmNext() {
    requestAutoStart(created.id);
    onLeave?.();
    router.push(`/reports/${created.id}`);
  }

  return (
    <div className="min-w-0">
      <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
        请核对从描述中识别的字段。确认后，按本地示例生成九章大纲。
      </p>

      <dl className="mt-5">
        {INFO_FIELDS.map(({ key, label }) => (
          <div key={key} className="min-w-0">
            <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
            <dd className="mt-0.5 break-words text-sm font-medium">
              {created.project_info[key] || "待补充"}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 rounded-[var(--radius-card)] bg-[var(--color-surface)] p-3">
        <p className="text-xs text-[var(--color-muted)]">需求描述</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
          {text.trim()}
        </p>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--color-muted)]">
        如需修改项目信息，请返回工作台，调整描述后重新创建。
      </p>

      <div className="mt-6 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center">
        <Button className="cta" onClick={onConfirmNext}>
          确认并生成九章大纲 <Icon name="next" />
        </Button>
        <ButtonLink href={`/reports/${created.id}`} variant="ghost" onClick={onLeave}>
          暂不生成，进入报告页
        </ButtonLink>
      </div>
    </div>
  );
}
