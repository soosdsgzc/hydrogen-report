/** 轻量自建 UI 组件（手册 5.4：先原生与自建，复杂度未到不引组件库）。 */
import Link from "@/navigation";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";

import { TONE_CLASSES, statusBadge } from "@/lib/status";

export type ButtonVariant = "primary" | "ghost" | "danger";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-card)] px-4 py-2.5 min-h-11 text-sm font-medium transition-[background-color,color,border-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--color-primary)] text-[var(--color-primary-fg)] hover:bg-[var(--color-primary-hover)]",
  ghost:
    "bg-[var(--color-bg)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-surface)]",
  danger: "bg-[var(--color-danger)] text-white hover:opacity-90",
};

export function buttonClassName(variant: ButtonVariant = "primary", className = ""): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  loading = false,
  loadingText = "处理中…",
  children,
  className = "",
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingText?: string;
}) {
  return (
    <button
      className={buttonClassName(variant, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? loadingText : children}
    </button>
  );
}

export function ButtonLink({
  href,
  onClick,
  variant = "primary",
  children,
  className = "",
}: {
  href: string;
  onClick?: () => void;
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} onClick={onClick} className={buttonClassName(variant, className)}>
      {children}
    </Link>
  );
}

export function Input({
  label,
  error,
  hint,
  trailing,
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
}) {
  const id = rest.id ?? rest.name;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text)]">
        {label}
      </label>
      <div className={trailing ? "with-action" : undefined}>
        <input
          id={id}
          className={`w-full rounded-[var(--radius-card)] border px-3 py-2.5 min-h-11 text-sm outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-teal-100 ${
            error ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
          } ${className}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        />
        {trailing}
      </div>
      {error ? (
        <p role="alert" id={`${id}-error`} className="text-sm text-[var(--color-danger)]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-[var(--color-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
}) {
  const id = rest.id ?? rest.name;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text)]">
        {label}
      </label>
      <textarea
        id={id}
        className={`min-h-36 rounded-[var(--radius-card)] border px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-teal-100 ${
          error ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
        } ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-[var(--color-danger)]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-[var(--color-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const badge = statusBadge(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-sm px-2.5 py-1 text-xs font-medium ${TONE_CLASSES[badge.tone]}`}
    >
      {badge.label}
    </span>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--color-danger)]"
    >
      <span>{message}</span>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 shrink-0 rounded-[var(--radius-card)] px-2 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
        >
          重试
        </button>
      ) : null}
    </div>
  );
}
