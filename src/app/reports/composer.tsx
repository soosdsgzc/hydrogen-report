import { useEffect, useRef } from "react";
import { Icon } from "@/components/cover";
import { Button, ErrorBanner } from "@/components/ui";
import { WaitNote } from "@/components/wait-note";
import { MAX_LENGTH, ProjectReview, useReportCreation } from "@/components/report-creation";
import type { ReportOut } from "@/lib/api/types";

const examples = [
  [
    "风光制氢",
    "拟在内蒙古鄂尔多斯建设风光制氢一体化示范项目，采用碱性电解水制氢工艺，年产绿氢 1 万吨。",
  ],
  ["加氢站", "拟在山东东营建设综合加氢站，日加氢能力 1000 公斤，服务园区物流车及公交车。"],
  ["氢能储运", "拟在河北张家口建设绿氢储运中心，采用高压气态储氢及长管拖车运输，日配送能力 5 吨。"],
];

export function Composer({ onDismiss }: { onDismiss: (report: ReportOut) => void }) {
  const {
    text,
    setText,
    fieldError,
    setFieldError,
    error,
    submitting,
    created,
    createReport,
    onSubmit,
  } = useReportCreation();
  const field = useRef<HTMLTextAreaElement>(null);
  const review = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (created) review.current?.showModal();
  }, [created]);

  function setRequirement(value: string) {
    setText(value);
    setFieldError(null);
  }

  return (
    <>
      <form className="composer" onSubmit={onSubmit}>
        <textarea
          ref={field}
          aria-label="项目需求描述"
          name="requirement_text"
          placeholder="试试下方示例，或填写虚构的地点、工艺和规模…"
          rows={3}
          maxLength={MAX_LENGTH}
          value={text}
          disabled={submitting}
          onChange={(e) => setRequirement(e.target.value)}
          aria-invalid={!!fieldError}
          aria-describedby={fieldError ? "requirement-error" : undefined}
        />
        {fieldError && (
          <p role="alert" id="requirement-error">
            {fieldError}
          </p>
        )}
        {!fieldError && text.length >= MAX_LENGTH * 0.9 && (
          <p className="composer-count" role="status">
            {text.length === MAX_LENGTH ? "已达到字数上限，请核对末尾内容　" : ""}
            {text.length} / {MAX_LENGTH}
          </p>
        )}
        {submitting && <WaitNote>正在提取项目信息，请保持页面打开。</WaitNote>}
        {error && <ErrorBanner message={error.userMessage} onRetry={() => void createReport()} />}
        <div className="composer-bottom">
          <div className="examples">
            <span>
              <Icon name="book" />
              示例
            </span>
            {examples.map(([label, value]) => (
              <button
                key={label}
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (
                    text.trim() &&
                    !examples.some(([, sample]) => sample === text) &&
                    !window.confirm("使用示例会替换已输入的内容，继续吗？")
                  )
                    return;
                  setRequirement(value);
                  field.current?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <Button
            className="cta"
            type="submit"
            loading={submitting}
            loadingText="正在提取信息…"
            disabled={!!created}
          >
            开始编制报告 <Icon name="next" />
          </Button>
        </div>
      </form>
      {created && (
        <dialog
          className="review-modal"
          ref={review}
          aria-labelledby="review-title"
          onClose={() => onDismiss(created)}
        >
          <div className="review-top">
            <h2 id="review-title">核对项目信息</h2>
            <button aria-label="关闭并保留报告" onClick={() => review.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          <div className="wizard">
            <ProjectReview text={text} created={created} onLeave={() => review.current?.close()} />
          </div>
        </dialog>
      )}
    </>
  );
}
