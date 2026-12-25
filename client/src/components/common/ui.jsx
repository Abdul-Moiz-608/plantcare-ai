import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw, X } from 'lucide-react';
import client, { dataOf } from '../../api/client';

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function LoadingState({ message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status">
      <Spinner className="h-8 w-8 text-forest-600 dark:text-leaf-400" />
      <p className="muted text-sm">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center" role="alert">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-300">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <p className="max-w-md text-sm">{message || 'Something went wrong while loading this.'}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="surface-muted flex h-12 w-12 items-center justify-center rounded-full text-forest-700 dark:text-leaf-400">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="font-semibold">{title}</h3>
      {message && <p className="muted max-w-md text-sm">{message}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="muted mt-1 max-w-2xl text-sm">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const badgeStyles = {
  low: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  moderate: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  high: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  none: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200',
  healthy: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200',
  diseased: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
  uncertain: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  completed: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200',
  open: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  reviewing: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  resolved: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200',
  closed: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  admin: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  farmer: 'bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200',
};

export function Badge({ value, children }) {
  const key = String(value ?? '').toLowerCase();
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyles[key] || 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'}`}>
      {children ?? value}
    </span>
  );
}

export function Pagination({ meta, page, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-between gap-4">
      <p className="muted text-sm">
        Page {meta.page} of {meta.totalPages} · {meta.total} result{meta.total === 1 ? '' : 's'}
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn-secondary px-3 py-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button type="button" className="btn-secondary px-3 py-2" disabled={page >= meta.totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', busy, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="card w-full max-w-sm p-6">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="muted mt-2 text-sm">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`card my-6 w-full p-6 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="muted rounded-lg p-1 hover:opacity-70" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Confidence bar; colour reflects strength, never implies a guarantee. */
export function ConfidenceBar({ confidence, label }) {
  const value = Math.max(0, Math.min(1, Number(confidence) || 0));
  const colour = value >= 0.8 ? 'bg-leaf-500' : value >= 0.6 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div>
      {label && <div className="mb-1 flex justify-between text-xs"><span className="muted">{label}</span><span className="font-semibold">{(value * 100).toFixed(1)}%</span></div>}
      <div className="surface-muted h-2.5 overflow-hidden rounded-full" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin="0" aria-valuemax="100">
        <div className={`h-full rounded-full transition-all duration-700 ${colour}`} style={{ width: `${value * 100}%` }} />
      </div>
    </div>
  );
}

function Dot({ ok, unknown }) {
  const cls = unknown ? 'bg-stone-400' : ok ? 'bg-leaf-500' : 'bg-red-500';
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${cls}`} aria-hidden />;
}

/** Live system status from GET /api/health (database / AI / chatbot). */
export function HealthIndicator({ compact = false, dark = false }) {
  const [health, setHealth] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => client.get('/health')
      .then((res) => { if (!cancelled) { setHealth(dataOf(res)); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    load();
    const id = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  const items = failed || !health
    ? [{ label: 'API', ok: false, unknown: !failed }]
    : [
        { label: 'Database', ok: !!health.database?.connected },
        { label: 'AI model', ok: !!health.ai?.configured && health.ai?.reachable !== false, unknown: !health.ai?.configured },
        { label: 'Chatbot', ok: !!health.chatbot?.configured, unknown: !health.chatbot?.configured },
      ];
  const title = failed
    ? 'Health check failed — API unreachable'
    : health
      ? `Status: ${health.status}. AI: ${health.ai?.configured ? `${health.ai.provider || 'configured'}${health.ai.model ? ` (${health.ai.model})` : ''}` : 'not configured'}. Chatbot: ${health.chatbot?.configured ? health.chatbot.provider || 'configured' : 'database answers only'}.`
      : 'Checking system status…';

  return (
    <div title={title} className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${dark ? 'text-forest-100/80' : 'muted'}`} aria-label={title}>
      {!compact && <span className="font-semibold uppercase tracking-wide">System</span>}
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <Dot ok={item.ok} unknown={item.unknown} /> {item.label}
        </span>
      ))}
    </div>
  );
}
