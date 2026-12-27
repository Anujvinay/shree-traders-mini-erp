import type { ComponentProps, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  RotateCcw,
  Save as SaveIcon,
  Search,
  Trash2 as TrashIcon,
  X,
} from 'lucide-react';
import { errorText } from './formatters.js';
import { notify } from './notifications.js';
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
        <RotateCcw size={15} aria-hidden="true" />
        Retry
      </button>
    )}
  </div>
);
export const Loading = () => (
  <div className="state" role="status" aria-live="polite">
    Loading&hellip;
  </div>
);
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
}) => {
  const titleId = useId();
  const modalRef = useDialogAccessibility(onCancel);
  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <h3 id={titleId}>Confirm action</h3>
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
    </div>,
    document.body,
  );
};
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
export const TableScroll = ({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) => <div className={`table-panel${className ? ` ${className}` : ''}`}>{children}</div>;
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
      <X size={15} aria-hidden="true" />
      Close
    </button>
    <button className="primary" disabled={loading}>
      <SaveIcon size={15} aria-hidden="true" />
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
}) => {
  const titleId = useId();
  const modalRef = useDialogAccessibility(onClose);
  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={modalRef}
        className={wide || title.toLowerCase().includes('ledger') ? 'modal modal-wide' : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="panel-head">
          <h3 id={titleId}>{title}</h3>
          <button className="icon" onClick={onClose} aria-label={`Close ${title}`}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
};

function useDialogAccessibility(onClose: () => void) {
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;
    const previousBodyOverflow = document.body.style.overflow;
    const dialogLayer = modal?.closest('.modal-backdrop');
    const background = Array.from(document.body.children).filter(
      (element) => element !== dialogLayer,
    ) as HTMLElement[];
    const previousInert = background.map((element) => ({ element, inert: element.inert === true }));
    background.forEach((element) => {
      element.inert = true;
    });
    document.body.style.overflow = 'hidden';
    const focusable = () =>
      Array.from(
        modal?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) || [],
      );
    modal?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled])')?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousInert.forEach(({ element, inert }) => {
        element.inert = inert;
      });
      document.body.style.overflow = previousBodyOverflow;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, []);
  return modalRef;
}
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
        <ChevronLeft size={16} aria-hidden="true" />
        Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
        <ChevronRight size={16} aria-hidden="true" />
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
      <input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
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
      notify.success('Excel export downloaded.');
    } catch (exception) {
      const message = errorText(exception);
      setError(message);
      notify.error(message);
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
        <FileSpreadsheet size={16} aria-hidden="true" />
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
export const Empty = ({ text }: { text: string }) => (
  <div className="empty" role="status">
    {text}
  </div>
);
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
  icon,
}: {
  label: string;
  value: string;
  warn?: boolean;
  icon?: ReactNode;
}) => (
  <div className="metric">
    <p className="metric-label">
      {icon}
      {label}
    </p>
    <strong className={warn ? 'warn' : ''}>{value}</strong>
  </div>
);
export const Trash2 = (props: ComponentProps<typeof TrashIcon>) => (
  <TrashIcon {...props} aria-hidden={false} aria-label={props['aria-label'] || 'Delete'} />
);
