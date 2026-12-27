import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal, SortableHeader, ExportButton, TableScroll } from './ui.js';
import { toast } from 'sonner';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function SortableHeaderHarness() {
  const [sortBy, setSortBy] = useState<'name' | 'price'>();
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const sort = (field: 'name' | 'price') => {
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
  return (
    <table>
      <thead>
        <tr>
          <SortableHeader
            label="Name"
            field="name"
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={sort}
          />
          <SortableHeader
            label="Price"
            field="price"
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={sort}
          />
        </tr>
      </thead>
    </table>
  );
}

describe('SortableHeader', () => {
  it('transitions aria-sort and supports keyboard activation', async () => {
    const user = userEvent.setup();
    render(<SortableHeaderHarness />);
    const price = screen.getByRole('button', { name: /sort by price/i });
    expect(price.closest('th')).toHaveAttribute('aria-sort', 'none');
    await user.click(price);
    expect(price.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    await user.keyboard('{Enter}');
    expect(price.closest('th')).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('button', { name: /sort by name/i }).closest('th')).toHaveAttribute(
      'aria-sort',
      'none',
    );
  });
});

describe('TableScroll', () => {
  it('provides a dedicated scroll container without changing table semantics', () => {
    render(
      <TableScroll>
        <table>
          <tbody>
            <tr>
              <td>Product</td>
            </tr>
          </tbody>
        </table>
      </TableScroll>,
    );
    expect(screen.getByRole('table').parentElement).toHaveClass('table-panel');
  });
});

describe('Modal accessibility', () => {
  it('exposes dialog semantics, focuses the dialog and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Modal title="Ledger" onClose={onClose}>
        <button type="button">Inside</button>
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'Ledger' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Close Ledger' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('inerts the application background and restores it when closed', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    const { unmount } = render(
      <Modal title="Accessible modal" onClose={vi.fn()}>
        <button type="button">Inside</button>
      </Modal>,
      { container: root },
    );
    expect(root.inert).toBe(true);
    unmount();
    expect(root.inert).toBe(false);
    root.remove();
  });

  it('locks body scrolling while open and restores it on close', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(
      <Modal title="Scrollable modal" onClose={vi.fn()}>
        <button type="button">Inside</button>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
    document.body.style.overflow = '';
  });
});

describe('Export notifications', () => {
  it('notifies after a successful export', async () => {
    const user = userEvent.setup();
    render(<ExportButton onExport={async () => undefined} />);
    await user.click(screen.getByRole('button', { name: /export filtered data/i }));
    expect(toast.success).toHaveBeenCalledWith('Excel export downloaded.');
  });

  it('keeps an inline error and notifies when export fails', async () => {
    const user = userEvent.setup();
    render(
      <ExportButton
        onExport={async () => {
          throw new Error('Export failed');
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: /export filtered data/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Export failed');
    expect(toast.error).toHaveBeenCalledWith('Export failed');
  });
});
