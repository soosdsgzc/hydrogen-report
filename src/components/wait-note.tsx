import { useEffect, useState, type ReactNode } from "react";

// 仅显示本页的实际等待时间。任务由浏览器本地处理。
export function WaitNote({ after = 8, children }: { after?: number; children: ReactNode }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000);
      if (seconds >= after && !document.hidden) setElapsed(seconds);
    }, 1000);
    return () => clearInterval(timer);
  }, [after]);
  if (!elapsed) return null;
  return (
    <div className="wait-note">
      <span role="timer">已等待 {elapsed} 秒</span>
      {children}
    </div>
  );
}
