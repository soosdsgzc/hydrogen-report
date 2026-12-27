import Link from "@/navigation";
import { useEffect, useRef, useState } from "react";
import type { MouseEventHandler, ReactNode } from "react";
import type { ProjectInfo } from "@/lib/api/types";

const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  sort: "M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  close: "m6 6 12 12M6 18 18 6",
  show: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  hide: "M3 3l18 18M9 5.5Q17 3 22 12l-2.5 3.5M6 7Q3 9 2 12q5 9 14 6M10 10a3 3 0 0 0 4 4",
  back: "M20 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  flask: "M7 3h10M9 3v6L3 20q0 1 1 1h16q1 0 1-1L15 9V3M7 14h10",
  leaf: "M3 21 15 9M5 19C0 4 16 6 21 3c-1 7-1 19-16 16Z",
  cloud: "M6 19h12a5 5 0 0 0 .6-10 7 7 0 0 0-13.5.5A4.8 4.8 0 0 0 6 19ZM9 12l2 2 4-4",
  pencil: "m3 21 5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L4 16Z M15 5l4 4",
  refresh: "M21 4v6h-6M3 20v-6h6M3 10a9 9 0 0 1 18 0M3 14a9 9 0 0 0 18 0",
  minus: "M5 12h14",
  plus: "M5 12h14M12 5v14",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  exit: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  book: "M5 3h11l4 4v14H5Zm10 0v5h5M9 12h7M9 16h5",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      className="glyph"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Brand() {
  return <span className="brand">氢研</span>;
}

export function Cover({
  title,
  info,
  tools,
  children,
  back = true,
  onBack,
  eyebrow = "可行性研究报告",
}: {
  title: string;
  info?: ProjectInfo;
  tools?: ReactNode;
  children?: ReactNode;
  back?: boolean;
  onBack?: MouseEventHandler<HTMLAnchorElement>;
  eyebrow?: string;
}) {
  const cover = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!info || !cover.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setCompact(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(cover.current);
    return () => observer.disconnect();
  }, [info]);

  const scenic =
    !info ||
    /绿氢|电解水|风光制氢|光伏制氢|风电制氢|PEM|AEM|ALK/i.test(
      `${info.project_name} ${info.tech_route}`,
    );
  const facts = [
    ["pin", info?.location],
    ["flask", info?.tech_route],
    ["leaf", info?.scale],
  ] as const;
  return (
    <header
      ref={cover}
      className={`cover ${scenic ? "scenic" : "plain"} ${info ? "project" : "landing"}`}
    >
      <div className="wrap">
        <div className="mast">
          <Brand />
          {back && (
            <Link href="/reports#library" onClick={onBack} className="back">
              <Icon name="back" />
              我的报告
            </Link>
          )}
          <div className="tools">{tools}</div>
        </div>
        <div className="cover-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className={title.length > 20 ? "long-title" : ""}>
            {info
              ? title
                  .split(
                    /(风光制氢|电解水制氢|一体化|示范项目|光伏制氢|风电制氢|燃料电池|绿氢制备|综合加氢站)/g,
                  )
                  .map((part, index) => (index % 2 ? <span key={index}>{part}</span> : part))
              : title}
          </h1>
          {info && (
            <ul className="facts">
              {facts.map(
                ([icon, value]) =>
                  value && (
                    <li key={icon}>
                      <Icon name={icon} />
                      {value}
                    </li>
                  ),
              )}
            </ul>
          )}
          {children}
        </div>
      </div>
      {info && compact && (
        <div className="mini-cover">
          <div className="wrap">
            <Link href="/reports#library" onClick={onBack} aria-label="我的报告">
              <Icon name="back" />
            </Link>
            <strong>{title}</strong>
            <button onClick={() => cover.current?.scrollIntoView()} aria-label="回到项目封面">
              <Icon name="up" />
            </button>
          </div>
        </div>
      )}
      {scenic && <span className="credit">本地演示 · 不调用模型</span>}
    </header>
  );
}
