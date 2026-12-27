import { act, fireEvent, screen } from '@testing-library/react';
import type * as ApiModule from '../services/api.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Customers } from './customers/CustomersPage.js';
import { Products } from './products/ProductsPage.js';
import { renderWithProviders } from '../test/test-utils.js';

const mocks = vi.hoisted(() => ({
  customersQuery: vi.fn(),
  productsQuery: vi.fn(),
  lazyCustomers: vi.fn(() => [vi.fn()]),
  lazyProducts: vi.fn(() => [vi.fn()]),
  mutation: vi.fn(() => [vi.fn(), { isLoading: false }]),
}));

vi.mock('../services/api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiModule>();
  return {
    ...actual,
    useCustomersQuery: mocks.customersQuery,
    useProductsQuery: mocks.productsQuery,
    useLazyCustomersQuery: mocks.lazyCustomers,
    useLazyProductsQuery: mocks.lazyProducts,
    useCreateCustomerMutation: mocks.mutation,
    useUpdateCustomerMutation: mocks.mutation,
    useDeleteCustomerMutation: mocks.mutation,
    useCreateProductMutation: mocks.mutation,
    useUpdateProductMutation: mocks.mutation,
    useDeleteProductMutation: mocks.mutation,
  };
});

const customer = {
  _id: 'customer-1',
  name: 'Rice Buyer',
  phone: '9000000000',
  stateCode: '23',
};
const product = {
  _id: 'product-1',
  name: 'Rice Product',
  sku: 'RICE-1',
  unit: 'Pcs' as const,
  price: 100,
  gstRate: 5,
  stock: 10,
  reorderLevel: 2,
};

const pageResult = <T,>(row: T, page: number) => ({
  isLoading: false,
  error: undefined,
  refetch: vi.fn(),
  data: { data: [row], total: 20, page, limit: 10 },
});

describe('debounced list page queries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Customers skips the stale page-one request and preserves sorting while searching', () => {
    const requests: Array<{ args: Record<string, unknown>; options?: { skip?: boolean } }> = [];
    mocks.customersQuery.mockImplementation((args, options) => {
      if (!options?.skip) requests.push({ args, options });
      return pageResult(customer, args.page);
    });
    renderWithProviders(<Customers role="sales" />);
    fireEvent.click(screen.getByRole('button', { name: /sort by name/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const beforeSearch = requests.length;
    fireEvent.change(screen.getByPlaceholderText('Search by name or phone'), {
      target: { value: 'rice' },
    });
    expect(requests.slice(beforeSearch).some(({ args }) => args.q === '')).toBe(false);
    act(() => vi.advanceTimersByTime(349));
    expect(requests.length).toBe(beforeSearch);
    act(() => vi.advanceTimersByTime(1));
    const final = requests.at(-1)!;
    expect(final.args).toMatchObject({ page: 1, q: 'rice', sortBy: 'name', sortOrder: 'asc' });
    fireEvent.change(screen.getByPlaceholderText('Search by name or phone'), {
      target: { value: '' },
    });
    act(() => vi.advanceTimersByTime(350));
    expect(requests.at(-1)!.args).toMatchObject({ page: 1, q: '', sortBy: 'name' });
  });

  it('Products preserves sorting and reaches the final debounced page-one query', () => {
    const requests: Array<{ args: Record<string, unknown>; options?: { skip?: boolean } }> = [];
    mocks.productsQuery.mockImplementation((args, options) => {
      if (!options?.skip) requests.push({ args, options });
      return pageResult(product, args.page);
    });
    renderWithProviders(<Products role="sales" />);
    fireEvent.click(screen.getByRole('button', { name: /sort by price/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const beforeSearch = requests.length;
    fireEvent.change(screen.getByPlaceholderText('Search name or SKU'), {
      target: { value: 'rice' },
    });
    act(() => vi.advanceTimersByTime(350));
    const final = requests.at(-1)!;
    expect(requests.slice(beforeSearch).some(({ args }) => args.q === '')).toBe(false);
    expect(final.args).toMatchObject({ page: 1, q: 'rice', sortBy: 'price', sortOrder: 'asc' });
  });
});
