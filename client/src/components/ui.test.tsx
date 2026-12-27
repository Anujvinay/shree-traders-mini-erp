import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SortableHeader } from './ui.js';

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
