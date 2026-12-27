import Link from "@/navigation";
import { useRef, useState } from "react";
import { Icon } from "@/components/cover";
import { reportsApi } from "@/lib/api";
import type { ReportOut } from "@/lib/api/types";
import { isAppError } from "@/lib/api/client";
import { bodyStatus } from "@/lib/chapter-progress";
import { useReportProgress, type OnReportChange, type Progress } from "./use-report-progress";
import { triggerBrowserDownload } from "@/lib/download";

const filters = ["全部", "未完成", "待确认", "已完成"] as const;
type Filter = (typeof filters)[number];
type TrackedProgress = ReturnType<typeof useReportProgress>;

function presentation(status: string, progress: Progress | null = null) {
  switch (status) {
    case "内容已生成":
    case "已优化":
      return { group: "已完成", label: "已完成", action: "查看报告", tone: "done" };
    case "大纲待确认":
      return { group: "待确认", label: "大纲待确认", action: "审阅大纲", tone: "pending" };
    case "待生成大纲":
      return { group: "未完成", label: "待生成大纲", action: "生成大纲", tone: "draft" };
    case "内容生成中": {
      const label = bodyStatus(progress);
      const group = "未完成";
      if (label === "正在生成") return { group, label, action: "查看进度", tone: "writing" };
      if (label === "待重试") return { group, label, action: "查看详情", tone: "failed" };
      if (label === "已完成") return { group, label, action: "查看报告", tone: "done" };
      return { group, label, action: "继续编制", tone: "paused" };
    }
    default:
      return { group: "", label: "状态未知", action: "查看报告", tone: "draft" };
  }
}

export function newestFirst(a: ReportOut, b: ReportOut) {
  return Date.parse(b.updated_at) - Date.parse(a.updated_at);
}

function RecentWork({ report, tracked }: { report: ReportOut; tracked: TrackedProgress }) {
  const { project_info: info } = report;
  const windOrSolar = /风电|风光|光伏/.test(
    `${info.project_name || report.name} ${info.tech_route}`,
  );
  const { progress, error, refresh, marker } = tracked;
  const { label, action, tone } = presentation(report.status, progress);
  const href = "/reports/" + report.id;
  const showProgress = progress && progress.total > 0;
  return (
    <section className="recent-work" aria-labelledby="recent-title">
      <h2 id="recent-title">最近工作</h2>
      <div className="current-report">
        <div className={windOrSolar ? "report-art" : "report-art plant"} aria-hidden />
        <div className="current-info">
          <h3>
            <Link href={href}>{info.project_name || report.name}</Link>
          </h3>
          <div className="current-facts">
            {info.location && (
              <span>
                <Icon name="pin" />
                {info.location}
              </span>
            )}
            {info.tech_route && <span>{info.tech_route}</span>}
            {info.scale && <span>{info.scale}</span>}
          </div>
        </div>
        <div className="current-progress">
          <div aria-live="polite">
            <span ref={marker} className={"report-status " + (error ? "failed" : tone)}>
              {error ? "进度获取失败" : label}
            </span>
            {error && (
              <button className="retry-progress" onClick={refresh}>
                重试
              </button>
            )}
            {showProgress && (
              <span className="chapter-count">
                已完成 {progress.done} / {progress.total} 章
              </span>
            )}
          </div>
          {showProgress && (
            <div
              className="segments"
              role="progressbar"
              aria-label="已完成章节"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
              aria-valuetext={progressText(progress)}
            >
              {progress.states.map((state, i) => (
                <span
                  key={i}
                  className={
                    state === "已完成"
                      ? "filled"
                      : state === "失败"
                        ? "failed"
                        : progress.currentSeq === i + 1
                          ? "running"
                          : ""
                  }
                  title={`第 ${i + 1} 章 · ${state === "生成中" && progress.currentSeq !== i + 1 ? "排队中" : state}`}
                />
              ))}
            </div>
          )}
          {showProgress && <p className="next-chapter">{progressText(progress)}</p>}
        </div>
        <Link href={href} className="resume">
          {action}
          <Icon name="next" />
        </Link>
      </div>
    </section>
  );
}

function progressText(progress: Progress) {
  if (progress.currentSeq) return `正在生成第 ${progress.currentSeq} 章`;
  if (progress.failed) return `第 ${progress.states.indexOf("失败") + 1} 章生成失败，可单独重试`;
  if (progress.pending)
    return progress.done
      ? `还剩 ${progress.pending} 章，已完成内容会保留`
      : "大纲已确认，可开始生成正文";
  return progress.allDone ? "全部章节已完成" : "请查看各章状态";
}

function ReportRow({
  report,
  onChange,
  pinned,
  created,
}: {
  report: ReportOut;
  onChange: OnReportChange;
  pinned?: TrackedProgress;
  created: boolean;
}) {
  const { marker, ...own } = useReportProgress(pinned ? undefined : report, onChange);
  const { progress, error: progressError, refresh } = pinned ?? own;
  const { label, action, tone } = presentation(report.status, progress);
  const href = "/reports/" + report.id;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [downloaded, setDownloaded] = useState(false);
  const shortName = report.name.replace(/可行性研究报告$/, "") || report.name;
  const date = created ? report.created_at : report.updated_at;
  async function download() {
    if (busy) return;
    setBusy(true);
    setDownloaded(false);
    setError("");
    try {
      const { blob, filename } = await reportsApi.exportDocx(report.id);
      triggerBrowserDownload(blob, filename);
      setDownloaded(true);
    } catch (err) {
      setError(isAppError(err) ? err.userMessage : "下载失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="file-row">
      <Link className="file-title" href={href} title={report.name} aria-label={report.name}>
        <Icon name="book" />
        <span>{shortName}</span>
      </Link>
      <span className="file-location">{report.project_info.location || "地点待补充"}</span>
      <span
        ref={marker}
        className={"report-status " + (progressError ? "failed" : tone)}
        aria-live="polite"
      >
        {progressError ? (
          <button className="retry-progress" onClick={refresh}>
            重新获取进度
          </button>
        ) : (
          label
        )}
        {progress && progress.total > 0 && (
          <span className="row-count">
            {progress.done}/{progress.total} 章
          </span>
        )}
      </span>
      <time dateTime={date} title={created ? "创建日期" : "更新日期"}>
        {date.slice(0, 10).replaceAll("-", ".")}
      </time>
      {tone === "done" ? (
        <button className="file-action" onClick={download} disabled={busy}>
          <Icon name="download" />
          {busy ? "正在导出…" : downloaded ? "再次下载" : "导出 Word"}
        </button>
      ) : (
        <Link className="file-action" href={href}>
          {action}
          <Icon name="next" />
        </Link>
      )}
      {error && (
        <p className="export-error" role="alert">
          {error}
        </p>
      )}
      {downloaded && (
        <p role="status" className="export-ok">
          已开始下载 Word 文档
        </p>
      )}
    </li>
  );
}

export function ReportLibrary({
  reports,
  archive,
  onChange,
  onCreate,
}: {
  reports: ReportOut[];
  archive: boolean;
  onChange: OnReportChange;
  onCreate: () => void;
}) {
  const recent =
    !archive && (reports.length > 1 || reports[0].status === "内容生成中") ? reports[0] : undefined;
  const pinnedId = recent?.id;
  const tracked = useReportProgress(recent, onChange);
  const field = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<Filter>("全部");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("最近更新");
  const search = query.trim().toLocaleLowerCase();
  // 工作台已置顶的报告只展示一次，主动搜索、筛选和排序时检索完整列表。
  const omitPinned = reports.length > 1 && filter === "全部" && !search && order === "最近更新";
  const rows = reports
    .filter((r) => {
      if (omitPinned && pinnedId === r.id) return false;
      const group = presentation(r.status).group;
      if (
        filter === "未完成" ? !group || group === "已完成" : filter !== "全部" && group !== filter
      )
        return false;
      return (
        !search ||
        [r.name, ...Object.values(r.project_info)].some((v) =>
          v?.toLocaleLowerCase().includes(search),
        )
      );
    })
    .sort((a, b) =>
      order === "项目名称"
        ? a.name.localeCompare(b.name, "zh-CN")
        : order === "最近创建"
          ? Date.parse(b.created_at) - Date.parse(a.created_at)
          : newestFirst(a, b),
    );
  if (recent && reports.length === 1) return <RecentWork report={recent} tracked={tracked} />;
  return (
    <>
      {recent && <RecentWork report={recent} tracked={tracked} />}
      <section className="report-library" aria-labelledby="library-title">
        {archive && (
          <div className="archive-heading">
            <h2 id="library-title">
              我的报告
              <span className="library-count" aria-live="polite">
                {filter !== "全部" || search ? `找到 ${rows.length} 份` : `共 ${reports.length} 份`}
              </span>
            </h2>
            <button onClick={onCreate}>
              <Icon name="plus" />
              新建报告
            </button>
          </div>
        )}
        <div className="library-head">
          {!archive && <h2 id="library-title">我的报告</h2>}
          <div className="report-filters" role="group" aria-label="筛选报告">
            {filters.map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={f === filter}>
                {f}
              </button>
            ))}
          </div>
          <div className="library-tools">
            <div className="search-control">
              <Icon name="search" />
              <input
                ref={field}
                type="search"
                aria-label="搜索项目"
                placeholder="搜索项目"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !e.nativeEvent.isComposing) setQuery("");
                }}
              />
              {query && (
                <button
                  aria-label="清空搜索"
                  onClick={() => {
                    setQuery("");
                    field.current?.focus();
                  }}
                >
                  <Icon name="close" />
                </button>
              )}
            </div>
            <label className="order-control">
              <Icon name="sort" />
              <select
                aria-label="报告排序"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
              >
                <option>最近更新</option>
                <option>最近创建</option>
                <option>项目名称</option>
              </select>
              <Icon name="down" />
            </label>
          </div>
        </div>
        {rows.length > 0 ? (
          <>
            {archive && (
              <div className="file-head" aria-hidden>
                <span>项目名称</span>
                <span>项目地点</span>
                <span>编制进度</span>
                <span>{order === "最近创建" ? "创建日期" : "更新日期"}</span>
                <span>操作</span>
              </div>
            )}
            <ul>
              {rows.map((r) => (
                <ReportRow
                  key={r.id}
                  report={r}
                  onChange={onChange}
                  pinned={r.id === pinnedId ? tracked : undefined}
                  created={order === "最近创建"}
                />
              ))}
            </ul>
          </>
        ) : (
          <div className="no-reports" role="status">
            没有符合条件的报告
            <button
              onClick={() => {
                setQuery("");
                setFilter("全部");
                setOrder("最近更新");
              }}
            >
              重置筛选
            </button>
          </div>
        )}
      </section>
    </>
  );
}
