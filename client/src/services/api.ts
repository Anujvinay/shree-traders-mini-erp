import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type {
  Customer,
  CustomerSort,
  DashboardData,
  Invoice,
  InvoiceSort,
  InventorySort,
  Order,
  OrderAudit,
  OrderSort,
  Page,
  Product,
  ProductSort,
  SortOrder,
  User,
} from '../types/index.js';
type Login = User;
const baseQuery = fetchBaseQuery({
  baseUrl: '/api',
  credentials: 'include',
  prepareHeaders: (headers) => {
    headers.set('content-type', 'application/json');
    return headers;
  },
});
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: [
    'Auth',
    'Dashboard',
    'Customers',
    'Products',
    'Orders',
    'Invoices',
    'Inventory',
    'OrderAudit',
  ],
  endpoints: (builder) => ({
    login: builder.mutation<Login, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Auth'],
    }),
    me: builder.query<User, void>({ query: () => '/auth/me', providesTags: ['Auth'] }),
    dashboard: builder.query<DashboardData, void>({
      query: () => '/dashboard',
      providesTags: ['Dashboard', 'Orders', 'Products', 'Customers'],
    }),
    customers: builder.query<
      Page<Customer>,
      { page?: number; limit?: number; q?: string; sortBy?: CustomerSort; sortOrder?: SortOrder }
    >({
      query: (p) => ({
        url: '/customers',
        params: {
          page: p.page || 1,
          limit: p.limit || 10,
          q: p.q || '',
          ...(p.sortBy ? { sortBy: p.sortBy, sortOrder: p.sortOrder || 'desc' } : {}),
        },
      }),
      providesTags: ['Customers'],
    }),
    customer: builder.query<Customer, string>({
      query: (id) => `/customers/${id}`,
      providesTags: ['Customers'],
    }),
    createCustomer: builder.mutation<Customer, Partial<Customer>>({
      query: (body) => ({ url: '/customers', method: 'POST', body }),
      invalidatesTags: ['Customers', 'Dashboard'],
    }),
    updateCustomer: builder.mutation<Customer, { id: string; body: Partial<Customer> }>({
      query: ({ id, body }) => ({ url: `/customers/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Customers'],
    }),
    deleteCustomer: builder.mutation<{ message: string }, string>({
      query: (id) => ({ url: `/customers/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Customers', 'Dashboard'],
    }),
    products: builder.query<
      Page<Product>,
      { page?: number; limit?: number; q?: string; sortBy?: ProductSort; sortOrder?: SortOrder }
    >({
      query: (p) => ({
        url: '/products',
        params: {
          page: p.page || 1,
          limit: p.limit || 10,
          q: p.q || '',
          ...(p.sortBy ? { sortBy: p.sortBy, sortOrder: p.sortOrder || 'desc' } : {}),
        },
      }),
      providesTags: ['Products'],
    }),
    product: builder.query<Product, string>({
      query: (id) => `/products/${id}`,
      providesTags: ['Products'],
    }),
    createProduct: builder.mutation<Product, Record<string, unknown>>({
      query: (body) => ({ url: '/products', method: 'POST', body }),
      invalidatesTags: ['Products', 'Inventory', 'Dashboard'],
    }),
    updateProduct: builder.mutation<Product, { id: string; body: Partial<Product> }>({
      query: ({ id, body }) => ({ url: `/products/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Products'],
    }),
    deleteProduct: builder.mutation<{ message: string }, string>({
      query: (id) => ({ url: `/products/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Products', 'Inventory', 'Dashboard'],
    }),
    inventory: builder.query<
      Page<Product>,
      {
        page?: number;
        limit?: number;
        q?: string;
        lowStock?: boolean;
        sortBy?: InventorySort;
        sortOrder?: SortOrder;
      }
    >({
      query: (p) => ({
        url: '/inventory',
        params: {
          page: p.page || 1,
          limit: p.limit || 10,
          q: p.q || '',
          ...(p.lowStock ? { lowStock: 'true' } : {}),
          ...(p.sortBy ? { sortBy: p.sortBy, sortOrder: p.sortOrder || 'desc' } : {}),
        },
      }),
      providesTags: ['Inventory'],
    }),
    ledger: builder.query<
      Page<Record<string, unknown>>,
      { productId: string; page?: number; limit?: number; reason?: string }
    >({
      query: (p) => ({
        url: `/inventory/${p.productId}/ledger`,
        params: { page: p.page || 1, limit: p.limit || 10, reason: p.reason || '' },
      }),
    }),
    orders: builder.query<
      Page<Order>,
      {
        page?: number;
        limit?: number;
        q?: string;
        status?: string;
        sortBy?: OrderSort;
        sortOrder?: SortOrder;
      }
    >({
      query: (p) => ({
        url: '/orders',
        params: {
          page: p.page || 1,
          limit: p.limit || 10,
          q: p.q || '',
          ...(p.status ? { status: p.status } : {}),
          ...(p.sortBy ? { sortBy: p.sortBy, sortOrder: p.sortOrder || 'desc' } : {}),
        },
      }),
      providesTags: ['Orders'],
    }),
    order: builder.query<Order, string>({
      query: (id) => `/orders/${id}`,
      providesTags: ['Orders'],
    }),
    orderAudit: builder.query<Page<OrderAudit>, { id: string; page?: number; limit?: number }>({
      query: ({ id, page = 1, limit = 20 }) => ({
        url: `/orders/${id}/audit`,
        params: { page, limit },
      }),
      providesTags: ['OrderAudit'],
    }),
    createOrder: builder.mutation<Order, Record<string, unknown>>({
      query: (body) => ({ url: '/orders', method: 'POST', body }),
      invalidatesTags: ['Orders', 'Dashboard'],
    }),
    editOrder: builder.mutation<Order, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/orders/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Orders', 'Dashboard', 'OrderAudit'],
    }),
    confirmOrder: builder.mutation<Order, string>({
      query: (id) => ({ url: `/orders/${id}/confirm`, method: 'POST' }),
      invalidatesTags: ['Orders', 'Products', 'Inventory', 'Dashboard', 'OrderAudit'],
    }),
    cancelOrder: builder.mutation<Order, string>({
      query: (id) => ({ url: `/orders/${id}/cancel`, method: 'POST' }),
      invalidatesTags: ['Orders', 'Products', 'Inventory', 'Dashboard', 'OrderAudit'],
    }),
    createInvoice: builder.mutation<Invoice, string>({
      query: (id) => ({ url: `/orders/${id}/invoice`, method: 'POST' }),
      invalidatesTags: ['Orders', 'Invoices', 'Dashboard', 'OrderAudit'],
    }),
    invoices: builder.query<
      Page<Invoice>,
      { page?: number; limit?: number; q?: string; sortBy?: InvoiceSort; sortOrder?: SortOrder }
    >({
      query: (p) => ({
        url: '/invoices',
        params: {
          page: p.page || 1,
          limit: p.limit || 10,
          q: p.q || '',
          ...(p.sortBy ? { sortBy: p.sortBy, sortOrder: p.sortOrder || 'desc' } : {}),
        },
      }),
      providesTags: ['Invoices'],
    }),
    invoice: builder.query<Invoice, string>({
      query: (id) => `/invoices/${id}`,
      providesTags: ['Invoices'],
    }),
  }),
});
export const {
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useDashboardQuery,
  useCustomersQuery,
  useLazyCustomersQuery,
  useCustomerQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useProductsQuery,
  useLazyProductsQuery,
  useProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useInventoryQuery,
  useLazyInventoryQuery,
  useLedgerQuery,
  useOrdersQuery,
  useLazyOrdersQuery,
  useOrderQuery,
  useOrderAuditQuery,
  useCreateOrderMutation,
  useEditOrderMutation,
  useConfirmOrderMutation,
  useCancelOrderMutation,
  useCreateInvoiceMutation,
  useInvoicesQuery,
  useLazyInvoicesQuery,
  useInvoiceQuery,
} = api;
