import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import { AlertTriangle, Search, Trash2 as TrashIcon, X } from 'lucide-react';
import { errorText } from './formatters.js';
import type { SortOrder } from '../types/index.js';
export const Badge = ({ status }: { status: string }) => (
  <span className={`badge ${status}`}>{status}</span>
);
export const StateMessage = ({ text, retry }: { text: string; retry?: () => void }) => (
  <div className="state">
    <AlertTriangle size={18} />
    <span>{text}</span>
    {retry && (
      <button className="secondary" onClick={retry}>
        Retry
      </button>
    )}
  </div>
);
export const Loading = () => <div className="state">Loading&hellip;</div>;
export const MutationError = ({ message }: { message?: string }) =>
  message ? <div className="error">{message}</div> : null;
export const Confirm = ({
  message,
  onConfirm,
  onCancel,
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <div className="modal-backdrop">
    <div className="modal">
      <h3>Confirm action</h3>
      <p className="muted">{message}</p>
      <div className="modal-actions">
        <button className="secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="danger" onClick={onConfirm}>
          Continue
        </button>
      </div>
    </div>
  </div>
);
export const PageHeader = ({
  title,
  subtitle,
  action,
  exportAction,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  exportAction?: ReactNode;
}) => (
  <div className="welcome">
    <div>
      <h1>{title}</h1>
      <p className="muted">{subtitle}</p>
    </div>
    <div className="page-actions">
      {exportAction}
      {action}
    </div>
  </div>
);
export const Panel = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) => (
  <section className="panel">
    <div className="panel-head">
      <div>
        <h3>{title}</h3>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
    </div>
    {children}
  </section>
);
export function SortableHeader<T extends string>({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
}: {
  label: string;
  field: T;
  sortBy?: T;
  sortOrder: SortOrder;
  onSort: (field: T) => void;
}) {
  const active = sortBy === field;
  const direction = active ? sortOrder : undefined;
  return (
    <th
      aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}
    >
      <button
        type="button"
        className={`sort-button${active ? ' active' : ''}`}
        onClick={() => onSort(field)}
        aria-label={`Sort by ${label}${active ? `, currently ${sortOrder === 'asc' ? 'ascending' : 'descending'}` : ''}`}
      >
        {label}
        <span aria-hidden="true">{active ? (sortOrder === 'asc' ? ' ▲' : ' ▼') : ' ↕'}</span>
      </button>
    </th>
  );
}
export const Field = ({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  disabled = false,
  pattern,
  minLength,
  maxLength,
  min,
  max,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number | 'any';
}) => (
  <label>
    {label}
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={required}
      disabled={disabled}
      pattern={pattern}
      minLength={minLength}
      maxLength={maxLength}
      min={min}
      max={max}
      step={step}
    />
  </label>
);
export const Actions = ({
  onClose,
  loading = false,
}: {
  onClose: () => void;
  loading?: boolean;
}) => (
  <div className="modal-actions">
    <button type="button" className="secondary" onClick={onClose}>
      Close
    </button>
    <button className="primary" disabled={loading}>
      {loading ? 'Saving\u2026' : 'Save'}
    </button>
  </div>
);
export const Modal = ({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) => (
  <div className="modal-backdrop">
    <div className={wide || title.toLowerCase().includes('ledger') ? 'modal modal-wide' : 'modal'}>
      <div className="panel-head">
        <h3>{title}</h3>
        <button className="icon" onClick={onClose} aria-label={`Close ${title}`}>
          <X size={18} />
        </button>
      </div>
      {children}
    </div>
  </div>
);
export const Pagination = ({
  page,
  total,
  limit,
  onChange,
}: {
  page: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
}) => {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="pagination">
      <button className="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
};
export const Toolbar = ({
  q,
  setQ,
  placeholder,
}: {
  q: string;
  setQ: (q: string) => void;
  placeholder: string;
}) => (
  <div className="toolbar">
    <div className="search">
      <Search size={16} aria-hidden="true" />
      <input value={q} onChange={(event) => setQ(event.target.value)} placeholder={placeholder} />
    </div>
  </div>
);
export function ExportButton({ onExport }: { onExport: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onExport();
    } catch (exception) {
      setError(errorText(exception));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="export-action">
      <button
        className="secondary"
        onClick={run}
        disabled={busy}
        aria-label="Export filtered data to Excel"
      >
        {busy ? 'Preparing XLSX\u2026' : 'Export XLSX'}
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
export const Empty = ({ text }: { text: string }) => <div className="empty">{text}</div>;
export const NotFound = () => (
  <div className="state">
    <div>
      <h1>Page not found</h1>
      <p className="muted">The requested page does not exist.</p>
    </div>
  </div>
);
export const Metric = ({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) => (
  <div className="metric">
    <p>{label}</p>
    <strong className={warn ? 'warn' : ''}>{value}</strong>
  </div>
);
export const Trash2 = (props: ComponentProps<typeof TrashIcon>) => (
  <TrashIcon {...props} aria-hidden={false} aria-label={props['aria-label'] || 'Delete'} />
);
