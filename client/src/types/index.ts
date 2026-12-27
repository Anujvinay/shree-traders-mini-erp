export type Role = 'admin' | 'sales';
export type User = { id: string; name: string; email: string; role: Role };
export type Customer = {
  _id: string;
  name: string;
  email?: string;
  phone: string;
  address?: string;
  gstin?: string;
  stateCode: string;
  active?: boolean;
  createdAt?: string;
};
export type Product = {
  _id: string;
  name: string;
  sku: string;
  description?: string;
  unit: 'Pcs' | 'Kg' | 'Box';
  price: number;
  gstRate: number;
  stock: number;
  reorderLevel: number;
  active?: boolean;
  createdAt?: string;
};
export type OrderLine = {
  product: string;
  name?: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  taxable?: number;
  tax?: number;
  total?: number;
};
export type Order = {
  _id: string;
  orderNumber?: string;
  customer: Customer | string;
  lines: OrderLine[];
  placeOfSupply: string;
  status: 'draft' | 'confirmed' | 'invoiced' | 'cancelled';
  subtotal: number;
  tax: number;
  total: number;
  createdAt?: string;
};
export type OrderAuditAction =
  | 'ORDER_CREATED'
  | 'ORDER_UPDATED'
  | 'ORDER_CONFIRMED'
  | 'ORDER_INVOICED'
  | 'ORDER_CANCELLED';
export type OrderAudit = {
  _id: string;
  order: string;
  orderNumber?: string;
  action: OrderAuditAction;
  actor: { id: string; name: string; email: string; role: Role };
  previousStatus?: Order['status'];
  resultingStatus?: Order['status'];
  createdAt: string;
};
export type Invoice = {
  _id: string;
  invoiceNumber: string;
  order: Order | string;
  issuedAt: string;
  invoiceDate?: string;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  amountInWords: string;
  seller: { name: string; address: string; stateCode: string };
  buyer: Customer;
  items: Array<OrderLine & { unit?: string }>;
};
export type Page<T> = { data: T[]; total: number; page: number; limit: number };
export type SortOrder = 'asc' | 'desc';
export type CustomerSort = 'name' | 'createdAt';
export type ProductSort = 'name' | 'sku' | 'price' | 'stock';
export type InventorySort = 'name' | 'sku' | 'stock';
export type OrderSort = 'orderNumber' | 'createdAt' | 'total';
export type InvoiceSort = 'invoiceNumber' | 'invoiceDate' | 'total';
export type DashboardData = {
  revenue: number;
  confirmedOrders: number;
  orderCounts: Partial<Record<Order['status'], number>>;
  topProducts: Array<{ product?: Product; quantity: number }>;
  lowStock: Product[];
  products: number;
  customers: number;
  orders: number;
};
