import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardCharts } from './DashboardCharts.js';
import type { DashboardData } from '../../types/index.js';

const data: DashboardData = {
  revenue: 1250,
  confirmedOrders: 3,
  orderCounts: { draft: 1, confirmed: 2, invoiced: 1, cancelled: 0 },
  topProducts: [
    {
      product: {
        _id: 'p1',
        name: 'Paper',
        sku: 'P-1',
        unit: 'Box',
        price: 10,
        gstRate: 18,
        stock: 5,
        reorderLevel: 2,
      },
      quantity: 12,
    },
  ],
  lowStock: [],
  products: 1,
  customers: 1,
  orders: 4,
};

describe('DashboardCharts', () => {
  it('renders accessible summaries for real order and product data', () => {
    render(<DashboardCharts data={data} />);
    expect(screen.getByLabelText('Order status distribution chart')).toBeInTheDocument();
    expect(screen.getByLabelText('Top five products by quantity sold chart')).toBeInTheDocument();
    expect(screen.getByText('Paper: 12 units')).toBeInTheDocument();
    expect(screen.getByText('confirmed: 2')).toBeInTheDocument();
  });

  it('shows meaningful empty states when no chart data exists', () => {
    render(<DashboardCharts data={{ ...data, orderCounts: {}, topProducts: [] }} />);
    expect(screen.getByText('No orders recorded yet')).toBeInTheDocument();
    expect(screen.getByText('No sales recorded this month')).toBeInTheDocument();
  });
});
