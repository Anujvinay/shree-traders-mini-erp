import { fireEvent, screen } from '@testing-library/react';
import type * as ApiModule from '../services/api.js';
import { describe, expect, it, vi } from 'vitest';
import { OrderDetail } from './orders/OrderDetailPage.js';
import { renderWithProviders } from '../test/test-utils.js';
import { Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ order: vi.fn(), audit: vi.fn() }));
const detailRoute = <OrderDetail role="sales" />;

vi.mock('../services/api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>();
  return { ...actual, useOrderQuery: mocks.order, useOrderAuditQuery: mocks.audit };
});

describe('OrderDetail audit history', () => {
  it('renders server-recorded actor, transition and timestamp', () => {
    mocks.order.mockReturnValue({
      isLoading: false,
      error: undefined,
      data: {
        _id: 'order-1',
        orderNumber: 'SO-2026-0001',
        status: 'confirmed',
        customer: { name: 'Buyer' },
        lines: [],
        subtotal: 100,
        tax: 18,
        total: 118,
      },
    });
    mocks.audit.mockReturnValue({
      isLoading: false,
      error: undefined,
      data: {
        data: [
          {
            _id: 'audit-1',
            order: 'order-1',
            action: 'ORDER_CONFIRMED',
            actor: { id: 'user-1', name: 'Sales User', email: 'sales@example.test', role: 'sales' },
            previousStatus: 'draft',
            resultingStatus: 'confirmed',
            createdAt: '2026-01-01T10:00:00.000Z',
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/orders/:id" element={detailRoute} />
      </Routes>,
      { route: '/orders/order-1' },
    );

    expect(screen.getByRole('heading', { name: 'Order history' })).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText('Sales User')).toBeInTheDocument();
    expect(screen.getByText('draft → confirmed')).toBeInTheDocument();
  });

  it('renders the empty state when the server returns no events', () => {
    mocks.order.mockReturnValue({
      isLoading: false,
      error: undefined,
      data: {
        _id: 'order-2',
        status: 'draft',
        customer: { name: 'Buyer' },
        lines: [],
        subtotal: 0,
        tax: 0,
        total: 0,
      },
    });
    mocks.audit.mockReturnValue({
      isLoading: false,
      error: undefined,
      data: { data: [], total: 0, page: 1, limit: 20 },
    });

    renderWithProviders(
      <Routes>
        <Route path="/orders/:id" element={detailRoute} />
      </Routes>,
      { route: '/orders/order-2' },
    );

    expect(screen.getByText('No history recorded.')).toBeInTheDocument();
  });

  it('requests and displays the next audit page beyond the first 20 events', () => {
    mocks.order.mockReturnValue({
      isLoading: false,
      error: undefined,
      data: {
        _id: 'order-3',
        status: 'draft',
        customer: { name: 'Buyer' },
        lines: [],
        subtotal: 0,
        tax: 0,
        total: 0,
      },
    });
    mocks.audit.mockImplementation(({ page }: { page: number }) => ({
      isLoading: false,
      error: undefined,
      data: {
        data: [
          {
            _id: `audit-${page}`,
            order: 'order-3',
            action: 'ORDER_CREATED',
            actor: {
              id: 'user-1',
              name: `Actor page ${page}`,
              email: 'sales@example.test',
              role: 'sales',
            },
            resultingStatus: 'draft',
            createdAt: '2026-01-01T10:00:00.000Z',
          },
        ],
        total: 21,
        page,
        limit: 20,
      },
    }));

    renderWithProviders(
      <Routes>
        <Route path="/orders/:id" element={detailRoute} />
      </Routes>,
      { route: '/orders/order-3' },
    );

    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(mocks.audit).toHaveBeenLastCalledWith(
      { id: 'order-3', page: 2, limit: 20 },
      { skip: false },
    );
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('Actor page 2')).toBeInTheDocument();
  });
});
