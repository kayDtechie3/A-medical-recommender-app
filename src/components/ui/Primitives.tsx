import React, { useEffect, useId } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MinusCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ToastItem } from '../../types/clinical.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 focus-visible:ring-offset-2 disabled:opacity-50';
  const sizes: Record<ButtonSize, string> = {
    sm: 'min-h-[34px] px-3 py-1.5 text-xs',
    md: 'min-h-[38px] px-4 py-2 text-sm',
  };
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-clinical-700 text-white hover:bg-clinical-800 border border-clinical-700',
    secondary: 'bg-surface text-ink border border-hairline-strong hover:bg-rail',
    ghost: 'bg-transparent text-ink-secondary border border-transparent hover:bg-rail hover:text-ink',
    danger: 'bg-critical-700 text-white hover:bg-red-800 border border-critical-700',
  };
  return (
    <button type={type} className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function TextInput({
  label,
  id,
  hint,
  error,
  required,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required ? <span className="ml-0.5 text-critical-700" aria-hidden="true">*</span> : null}
      </label>
      <input
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full min-h-[38px] rounded-md border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 focus-visible:border-clinical-700 disabled:bg-rail disabled:text-ink-muted ${
          error ? 'border-critical-700' : 'border-hairline-strong'
        }`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-critical-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function SelectInput({
  label,
  id,
  hint,
  error,
  required,
  className = '',
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required ? <span className="ml-0.5 text-critical-700" aria-hidden="true">*</span> : null}
      </label>
      <select
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full min-h-[38px] rounded-md border bg-surface px-3 py-2 text-sm text-ink transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 focus-visible:border-clinical-700 disabled:bg-rail disabled:text-ink-muted ${
          error ? 'border-critical-700' : 'border-hairline-strong'
        }`}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs text-critical-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextAreaInput({
  label,
  id,
  hint,
  error,
  required,
  className = '',
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
        {label}
        {required ? <span className="ml-0.5 text-critical-700" aria-hidden="true">*</span> : null}
      </label>
      <textarea
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 focus-visible:border-clinical-700 disabled:bg-rail disabled:text-ink-muted ${
          error ? 'border-critical-700' : 'border-hairline-strong'
        }`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-critical-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function InlineNotice({
  variant = 'info',
  title,
  children,
  className = '',
}: {
  variant?: 'info' | 'caution' | 'critical' | 'success';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: 'bg-clinical-50 border-clinical-200 text-clinical-900',
    caution: 'bg-caution-50 border-caution-200 text-amber-950',
    critical: 'bg-critical-50 border-critical-200 text-red-950',
    success: 'bg-nominal-50 border-nominal-200 text-green-950',
  };
  const iconColors = {
    info: 'text-clinical-700',
    caution: 'text-caution-700',
    critical: 'text-critical-700',
    success: 'text-nominal-700',
  };
  const Icon =
    variant === 'critical'
      ? ShieldAlert
      : variant === 'caution'
        ? AlertTriangle
        : variant === 'success'
          ? CheckCircle2
          : Info;

  return (
    <div
      role={variant === 'critical' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${styles[variant]} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColors[variant]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold leading-snug">{title}</p> : null}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

export function StatusText({
  tone,
  label,
  className = '',
}: {
  tone: 'nominal' | 'caution' | 'critical' | 'info' | 'neutral';
  label: string;
  className?: string;
}) {
  const styles = {
    nominal: 'text-nominal-700',
    caution: 'text-caution-700',
    critical: 'text-critical-700',
    info: 'text-clinical-700',
    neutral: 'text-ink-muted',
  };
  const Icon =
    tone === 'nominal'
      ? CheckCircle2
      : tone === 'caution'
        ? Clock
        : tone === 'critical'
          ? ShieldAlert
          : tone === 'info'
            ? Info
            : MinusCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[tone]} ${className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  items: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full flex-wrap items-center gap-1 rounded-md border border-hairline bg-rail p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 ${
              active ? 'bg-surface text-ink shadow-2xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' ? (
              <span className={`font-mono tabular-nums ${active ? 'text-clinical-700' : 'text-ink-subtle'}`}>
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  secondaryAction,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-hairline bg-surface px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>
      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export function SkeletonRows({ rows = 4, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-md border border-hairline bg-surface" aria-busy="true" aria-label="Loading records">
      <div className="divide-y divide-hairline">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid gap-4 px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, c) => (
              <div key={c} className="h-4 animate-pulse rounded bg-rail" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
      <div className="fixed inset-0 bg-ink/35" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 flex max-h-[90vh] w-full flex-col rounded-lg border border-hairline bg-surface shadow-lg ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-rail hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline bg-canvas px-6 py-3.5 rounded-b-lg">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SlideOver({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="fixed inset-0 bg-ink/30" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 flex h-full w-full flex-col border-l border-hairline bg-surface shadow-xl ${width}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-rail hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-hairline bg-canvas px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'primary',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger';
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={variant}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-secondary">{description}</p>
    </Modal>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  const styles = {
    success: 'border-nominal-200 bg-nominal-50 text-green-950',
    info: 'border-clinical-200 bg-clinical-50 text-clinical-900',
    caution: 'border-caution-200 bg-caution-50 text-amber-950',
    critical: 'border-critical-200 bg-critical-50 text-red-950',
  };
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 no-print"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm shadow-sm ${styles[toast.variant]}`}
        >
          <p className="leading-snug">{toast.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
          <div className="w-full max-w-lg rounded-lg border border-hairline bg-surface p-6">
            <h1 className="text-lg font-semibold text-ink">Unable to display this view</h1>
            <p className="mt-2 text-sm text-ink-muted">{this.state.message}</p>
            <div className="mt-5">
              <Button variant="primary" onClick={() => this.setState({ hasError: false, message: '' })}>
                Reload view
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
