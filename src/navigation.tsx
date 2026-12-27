import { useSyncExternalStore, type ComponentPropsWithoutRef } from "react";

const offline = location.protocol === "file:";
const base = location.href.split(/[?#]/)[0];

function localUrl(href: string) {
  if (href === "/reports#library") return base + "#library";
  if (href === "/reports/new") return base + (offline ? "#new=1" : "?new=1");
  if (href.startsWith("/reports/")) {
    return base + (offline ? "#report=" : "?report=") + encodeURIComponent(href.slice(9));
  }
  return base;
}

function navigate(href: string) {
  const target = localUrl(href);
  history.pushState(null, "", target);
  window.dispatchEvent(new Event("hashchange"));
  window.scrollTo({ top: 0, behavior: "instant" });
}

const router = { push: navigate };
export const useRouter = () => router;

function subscribe(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener("hashchange", notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener("hashchange", notify);
  };
}

export function usePage() {
  const search = useSyncExternalStore(subscribe, () => offline ? location.hash.slice(1) : location.search);
  return new URLSearchParams(search);
}

// 本地文件只能修改片段，章节滚动时保留当前报告的路由。
if (offline) document.addEventListener("click", (e) => {
  const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[href^="#chapter-"]');
  if (link && !e.defaultPrevented) {
    e.preventDefault();
    document.getElementById(link.hash.slice(1))?.scrollIntoView();
  }
});

export default function Link({ href = "", onClick, ...rest }: ComponentPropsWithoutRef<"a">) {
  return <a {...rest} href={localUrl(href)} onClick={(e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
    e.preventDefault();
    navigate(href);
  }} />;
}
