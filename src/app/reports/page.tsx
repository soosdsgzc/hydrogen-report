import Link from "@/navigation";
import { useEffectEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Brand, Icon } from "@/components/cover";
import { ErrorBanner } from "@/components/ui";
import { resetSamples, reportsApi } from "@/lib/api";
import { isAppError, makeAppError, type AppError } from "@/lib/api/client";
import type { ReportOut } from "@/lib/api/types";
import { Composer } from "./composer";
import { newestFirst, ReportLibrary } from "./report-library";

function subscribeView(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function setArchive(open: boolean) {
  window.location.hash = open ? "library" : "";
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportOut[] | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const archive = useSyncExternalStore(
    subscribeView,
    () => window.location.hash === "#library",
    () => false,
  );
  const [draftKey, setDraftKey] = useState(0);
  const [retry, setRetry] = useState(0);
  const menu = useRef<HTMLDetailsElement>(null);
  const focusComposer = useRef(false);

  function startReport() {
    focusComposer.current = true;
    setArchive(false);
  }

  useEffect(() => {
    if (archive || !focusComposer.current) return;
    focusComposer.current = false;
    document.querySelector<HTMLTextAreaElement>(".composer textarea")?.focus();
  }, [archive]);

  const handleError = useEffectEvent((reason: unknown) => {
    const err = isAppError(reason)
      ? reason
      : makeAppError("invalid_response", "报告加载失败", true);
    setError(err);
  });

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    async function load() {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const list = await reportsApi.list();
        if (cancelled) return;
        list.sort(newestFirst);
        setError(null);
        setReports(list);
      } catch (err) {
        if (!cancelled) handleError(err);
      } finally {
        inFlight = false;
      }
    }
    function resume() {
      if (!document.hidden) void load();
    }
    document.addEventListener("visibilitychange", resume);
    void load();
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", resume);
    };
  }, [retry]);

  useEffect(() => {
    function close(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  return (
    <main className={archive ? "workspace archive" : "workspace"}>
      <header className={archive ? "desk-header" : "desk-header scenic"}>
        <div className="wrap">
          <div className="mast">
            <Brand />
            <nav aria-label="报告导航">
              <button
                aria-current={!archive ? "page" : undefined}
                onClick={() => setArchive(false)}
              >
                工作台
              </button>
              <button aria-current={archive ? "page" : undefined} onClick={() => setArchive(true)}>
                我的报告
              </button>
            </nav>
            <details
              ref={menu}
              className="account-menu"
              onKeyDown={(e) => {
                if (e.key === "Escape") e.currentTarget.open = false;
              }}
            >
              <summary aria-label="演示选项">
                <span className="avatar">研</span>
                <span className="account">示例工作台</span>
                <Icon name="down" />
              </summary>
              <div>
                <Link
                  href="/reports/new"
                  onClick={() => {
                    if (menu.current) menu.current.open = false;
                  }}
                >
                  <Icon name="plus" />
                  新建报告
                </Link>
                <button onClick={() => {
                  if (!window.confirm("恢复四份内置示例的初始进度？你新建的报告会保留。")) return;
                  resetSamples();
                  if (menu.current) menu.current.open = false;
                  setRetry((i) => i + 1);
                }}>
                  恢复示例
                </button>
                <p className="preview-note">进度只在本标签页保留</p>
              </div>
            </details>
          </div>
          <div className="desk-copy" hidden={archive}>
            <h1>氢能项目可行性研究</h1>
            <p>从项目构想到九章初稿</p>
            <Composer
              key={draftKey}
              onDismiss={(created) => {
                setDraftKey((k) => k + 1);
                setReports((list) => [created, ...(list || []).filter((r) => r.id !== created.id)]);
                setRetry((v) => v + 1);
              }}
            />
          </div>
        </div>
        {!archive && <span className="credit">本地演示 · 不调用模型</span>}
      </header>
      <div className="wrap desk-body">
        {error && (
          <ErrorBanner
            message={error.userMessage}
            onRetry={() => {
              setError(null);
              setRetry((n) => n + 1);
            }}
          />
        )}
        {!error && reports === null && <p role="status">正在加载报告…</p>}
        {reports?.length === 0 && (
          <section className="first-project">
            <h2>还没有报告</h2>
            <p>输入一段项目需求，核对提取结果后即可生成九章大纲。</p>
            <ol>
              {["需求解析", "大纲规划", "逐章编制", "全文预览", "导出 Word"].map((step, i) => (
                <li key={step}>
                  <span>0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            {archive && (
              <button className="resume" onClick={startReport}>
                开始编制报告
                <Icon name="next" />
              </button>
            )}
          </section>
        )}
        {reports && reports.length > 0 && (
          <ReportLibrary
            key={String(archive)}
            reports={reports}
            archive={archive}
            onCreate={startReport}
            onChange={(updated) => {
              setReports(
                (list) =>
                  list?.map((r) => (r.id === updated.id ? updated : r)).sort(newestFirst) ?? null,
              );
            }}
          />
        )}
      </div>
    </main>
  );
}
