import { Cover, Icon } from "@/components/cover";
import { Button, ErrorBanner, Textarea } from "@/components/ui";
import { WaitNote } from "@/components/wait-note";
import { MAX_LENGTH, ProjectReview, useReportCreation } from "@/components/report-creation";

export default function NewReportPage() {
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
  if (created) {
    return (
      <main>
        <Cover title="项目信息已提取" eyebrow="新建可行性研究报告" />
        <div className="wrap wizard">
          <div className="step">
            <h2>核对项目信息</h2>
            <span>步骤 2 / 2</span>
          </div>
          <ProjectReview created={created} text={text} />
        </div>
      </main>
    );
  }

  return (
    <main>
      <Cover title="新建报告" eyebrow="新建可行性研究报告" />
      <div className="wrap wizard">
        <div className="step">
          <h2>描述项目需求</h2>
          <span>步骤 1 / 2</span>
        </div>
        <div className="min-w-0">
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
            请使用虚构的项目名称、技术路线、规模和地点。演示按本地模板生成，进度只在当前标签页保留。
          </p>

          {error ? (
            <div className="mt-4">
              <ErrorBanner message={error.userMessage} onRetry={() => void createReport()} />
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4">
            <div>
              <Textarea
                label="项目需求描述"
                name="requirement_text"
                value={text}
                disabled={submitting}
                maxLength={MAX_LENGTH}
                rows={7}
                placeholder="例如，拟在河北张家口建设绿氢储运中心，采用高压气态储氢及长管拖车运输，日配送能力 5 吨。"
                hint="请填写 10 至 2000 个字。"
                error={fieldError ?? undefined}
                onChange={(e) => {
                  setText(e.target.value);
                  setFieldError(null);
                }}
              />
              <p className="mt-1 text-right text-xs text-[var(--color-muted)]">
                {text.length} / {MAX_LENGTH}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="submit"
                loading={submitting}
                loadingText="正在提取项目信息…"
                className="cta sm:w-auto"
              >
                提取项目信息 <Icon name="next" />
              </Button>
              {submitting && <WaitNote>正在提取项目信息，请保持页面打开。</WaitNote>}
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
