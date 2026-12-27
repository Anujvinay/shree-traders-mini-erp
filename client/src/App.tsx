import type { ComponentProps, FormEvent, ReactNode } from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  AlertTriangle,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Trash2 as TrashIcon,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import {
  api,
  useCancelOrderMutation,
  useConfirmOrderMutation,
  useCreateCustomerMutation,
  useCreateInvoiceMutation,
  useCreateOrderMutation,
  useCreateProductMutation,
  useCustomerQuery,
  useCustomersQuery,
  useDashboardQuery,
  useDeleteCustomerMutation,
  useDeleteProductMutation,
  useEditOrderMutation,
  useInventoryQuery,
  useInvoiceQuery,
  useInvoicesQuery,
  useLedgerQuery,
  useLoginMutation,
  useMeQuery,
  useOrderQuery,
  useOrdersQuery,
  useProductQuery,
  useProductsQuery,
  useUpdateCustomerMutation,
  useUpdateProductMutation,
} from './services/api.js';
import type { Customer, Invoice, Order, Page, Product, Role } from './types/index.js';
import './styles.css';
type CustomerFormValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
  stateCode: string;
  gstin: string;
};
type ProductCreateValues = {
  name: string;
  sku: string;
  description: string;
  unit: Product['unit'];
  price: number;
  gstRate: number;
  reorderLevel: number;
  openingStock: number;
};
type ProductUpdateValues = Omit<ProductCreateValues, 'sku' | 'openingStock'>;
type OrderForm = {
  customer: string;
  placeOfSupply: string;
  lines: Array<{ product: string; quantity: number }>;
};
type LedgerRow = {
  change: number;
  runningBalance: number;
  reason: string;
  createdAt?: string;
  order?: { orderNumber?: string };
  createdBy?: { name?: string; email?: string };
};
type Theme = 'dark' | 'light';
const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: 'dark',
  toggle: () => undefined,
});
function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('st_theme', theme);
  }, [theme]);
  return (
    <ThemeContext.Provider
      value={{ theme, toggle: () => setTheme((value) => (value === 'dark' ? 'light' : 'dark')) }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
const ThemeToggle = () => {
  const { theme, toggle } = useContext(ThemeContext);
  return (
    <button
      className="theme-toggle"
      onClick={toggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
};
const Trash2 = (props: ComponentProps<typeof TrashIcon>) => (
  <TrashIcon {...props} aria-hidden={false} aria-label={props['aria-label'] || 'Delete'} />
);
const errorText = (error: unknown) => {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data;
    return data?.message || 'Request failed';
  }
  return error instanceof Error ? error.message : 'Request failed';
};
const money = (value: number | undefined) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const Badge = ({ status }: { status: string }) => (
  <span className={`badge ${status}`}>{status}</span>
);
const StateMessage = ({ text, retry }: { text: string; retry?: () => void }) => (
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
const Loading = () => <div className="state">Loading…</div>;
const MutationError = ({ message }: { message?: string }) =>
  message ? <div className="error">{message}</div> : null;
const Confirm = ({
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
async function fetchExportPage<T>(
  resource: string,
  params: Record<string, string | number | boolean>,
): Promise<Page<T>> {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, value]) => value !== '' && value !== false)
      .map(([key, value]) => [key, String(value)]),
  );
  const response = await fetch(`/api/${resource}?${query}`, {
    headers: { authorization: `Bearer ${localStorage.getItem('st_token') || ''}` },
  });
  if (!response.ok) throw new Error('Unable to load export data.');
  return response.json() as Promise<Page<T>>;
}
function PageExportButton({ title }: { title: string }) {
  const exportable = ['Customers', 'Products', 'Orders', 'Inventory', 'Invoices'].includes(title);
  if (!exportable) return null;
  const run = async () => {
    const module = await loadExcelExport();
    const q = (document.querySelector('.toolbar input') as HTMLInputElement | null)?.value || '';
    const status =
      (document.querySelector('.toolbar select') as HTMLSelectElement | null)?.value || '';
    const low =
      (document.querySelector('.toolbar input[type="checkbox"]') as HTMLInputElement | null)
        ?.checked || false;
    if (title === 'Customers') {
      await module.downloadCustomers(
        await fetchAllPages((page, limit) =>
          fetchExportPage<Customer>('customers', { page, limit, q }),
        ),
      );
    } else if (title === 'Products') {
      await module.downloadProducts(
        await fetchAllPages((page, limit) =>
          fetchExportPage<Product>('products', { page, limit, q }),
        ),
      );
    } else if (title === 'Orders') {
      await module.downloadOrders(
        await fetchAllPages((page, limit) =>
          fetchExportPage<Order>('orders', { page, limit, q, status }),
        ),
      );
    } else if (title === 'Inventory') {
      await module.downloadProducts(
        await fetchAllPages((page, limit) =>
          fetchExportPage<Product>('inventory', { page, limit, q, lowStock: low }),
        ),
      );
    } else {
      await module.downloadInvoices(
        await fetchAllPages((page, limit) =>
          fetchExportPage<Invoice>('invoices', { page, limit, q }),
        ),
      );
    }
  };
  return <ExportButton onExport={run} />;
}
const PageHeader = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) => (
  <div className="welcome">
    <div>
      <h1>{title}</h1>
      <p className="muted">{subtitle}</p>
    </div>
    <div className="page-actions">
      <PageExportButton title={title} />
      {action}
    </div>
  </div>
);
const Panel = ({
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
const Field = ({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  disabled = false,
  pattern,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  pattern?: string;
  maxLength?: number;
}) => (
  <label>
    {label}
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      disabled={disabled}
      pattern={pattern}
      maxLength={maxLength}
    />
  </label>
);
const Actions = ({ onClose, loading = false }: { onClose: () => void; loading?: boolean }) => (
  <div className="modal-actions">
    <button type="button" className="secondary" onClick={onClose}>
      Close
    </button>
    <button className="primary" disabled={loading}>
      {loading ? 'Saving…' : 'Save'}
    </button>
  </div>
);
const Modal = ({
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
const Pagination = ({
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
const Toolbar = ({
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
      <Search size={16} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
    </div>
  </div>
);
const MAX_EXPORT_ROWS = 10000;
const loadExcelExport = () => import('./services/excelExport.js');
async function fetchAllPages<T>(
  fetchPage: (page: number, limit: number) => Promise<Page<T>>,
): Promise<T[]> {
  const limit = 100;
  const first = await fetchPage(1, limit);
  if (first.total > MAX_EXPORT_ROWS)
    throw new Error(
      `Export is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-IN')} records. Refine your filters.`,
    );
  const rows = [...first.data];
  for (let page = 2; rows.length < first.total; page++) {
    const next = await fetchPage(page, limit);
    rows.push(...next.data);
  }
  return rows.slice(0, first.total);
}
function ExportButton({ onExport }: { onExport: () => Promise<void> }) {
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
        {busy ? 'Preparing XLSX…' : 'Export XLSX'}
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
const nav: Array<[string, string, typeof LayoutDashboard]> = [
  ['Dashboard', 'dashboard', LayoutDashboard],
  ['Customers', 'customers', Users],
  ['Products', 'products', Package],
  ['Orders', 'orders', ShoppingCart],
  ['Inventory', 'inventory', Warehouse],
  ['Invoices', 'invoices', FileText],
];
function Login() {
  const [login, { isLoading, error }] = useLoginMutation();
  const [email, setEmail] = useState('admin@shreetraders.in');
  const [password, setPassword] = useState('Admin@123');
  const navigate = useNavigate();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = await login({ email, password })
      .unwrap()
      .catch(() => undefined);
    if (!result) return;
    localStorage.setItem('st_token', result.token);
    navigate('/dashboard', { replace: true });
  };
  return (
    <main className="login">
      <div className="login-toolbar">
        <ThemeToggle />
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="brand-mark">ST</div>
        <p className="eyebrow">SHREE TRADERS</p>
        <h1>Business, in control.</h1>
        <p className="muted">Sign in to your operations workspace.</p>
        <label>
          Work email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <MutationError message={error && errorText(error)} />
        <button className="primary full" disabled={isLoading}>
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
function Protected() {
  const token = localStorage.getItem('st_token');
  const q = useMeQuery(undefined, { skip: !token });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  useEffect(() => {
    if (token && !q.isLoading && (q.error || !q.data)) {
      localStorage.removeItem('st_token');
      dispatch(api.util.resetApiState());
      navigate('/login', { replace: true });
    }
  }, [dispatch, navigate, q.data, q.error, q.isLoading, token]);
  if (!token) return <Navigate to="/login" replace />;
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <Loading />;
  return <Layout user={q.data} />;
}
function Layout({ user }: { user: { name: string; role: Role } }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();
  const logout = () => {
    localStorage.removeItem('st_token');
    dispatch(api.util.resetApiState());
    navigate('/login', { replace: true });
  };
  const active = location.pathname.split('/')[1] || 'dashboard';
  return (
    <div className="app">
      <aside className={open ? 'open' : ''}>
        <div className="logo">
          <div className="brand-mark small">ST</div>
          <span>
            Shree Traders<small>MINI ERP</small>
          </span>
          <button className="icon mobile-close" onClick={() => setOpen(false)}>
            <X />
          </button>
        </div>
        <div className="workspace">
          <span className="dot" /> Main workspace
        </div>
        <nav>
          {nav.map(([label, path, Icon]) => (
            <Link
              key={path}
              className={active === path ? 'active' : ''}
              to={`/${path}`}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="side-footer">
          <div className="user-pill">
            <div className="avatar">{user.name[0]}</div>
            <div>
              <b>{user.name}</b>
              <small>{user.role === 'admin' ? 'Administrator' : 'Sales user'}</small>
            </div>
          </div>
          <button className="logout" onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <section className="content">
        <header>
          <button className="icon menu" onClick={() => setOpen(true)}>
            <Menu />
          </button>
          <div>
            <p className="eyebrow">SHREE TRADERS ERP</p>
            <h2>{nav.find((item) => item[1] === active)?.[0] || 'Not found'}</h2>
          </div>
          <div className="header-actions">
            <span className="secure">
              <ShieldCheck size={15} /> Secure session
            </span>
            <ThemeToggle />
          </div>
        </header>
        <div className="page">
          <Routes>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/customers" element={<Customers role={user.role} />} />
            <Route path="/customers/:id" element={<CustomerDetail />} />
            <Route path="/products" element={<Products role={user.role} />} />
            <Route path="/products/:id" element={<ProductDetail />} />
            <Route path="/orders" element={<Orders role={user.role} />} />
            <Route path="/orders/:id" element={<OrderDetail role={user.role} />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/invoices/:id" element={<InvoiceDetail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </section>
    </div>
  );
}
function Dashboard() {
  const q = useDashboardQuery();
  if (q.isLoading) return <Loading />;
  if (q.error) return <StateMessage text={errorText(q.error)} retry={q.refetch} />;
  const d = q.data || {};
  const low = Array.isArray(d.lowStock) ? (d.lowStock as Product[]) : [];
  const top = Array.isArray(d.topProducts)
    ? (d.topProducts as Array<{ product?: Product; quantity: number }>)
    : [];
  return (
    <>
      <PageHeader title="Good morning" subtitle="Here’s the pulse of your business." />
      <div className="metrics">
        <Metric label="Current-month sales" value={money(Number(d.revenue))} />
        <Metric label="Confirmed sales" value={String(d.confirmedOrders || 0)} />
        <Metric label="Active customers" value={String(d.customers || 0)} />
        <Metric label="Low-stock products" value={String(low.length)} warn={low.length > 0} />
      </div>
      <div className="grid-two">
        <Panel title="Top five products" subtitle="Quantity sold in eligible current-month orders">
          {top.length ? (
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="right">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {top.map((item) => (
                  <tr key={item.product?._id}>
                    <td className="strong">{item.product?.name || 'Product'}</td>
                    <td className="right">{item.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text="No sales recorded this month" />
          )}
        </Panel>
        <Panel title="Order status" subtitle="All order states">
          <div className="snapshot">
            {Object.entries((d.orderCounts || {}) as Record<string, number>).map(
              ([status, count]) => (
                <div key={status}>
                  <Badge status={status} />
                  <b>{count}</b>
                </div>
              ),
            )}
          </div>
        </Panel>
      </div>
      <Panel title="Low stock" subtitle="Products at or below reorder level">
        {low.length ? (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
                <th>Reorder level</th>
              </tr>
            </thead>
            <tbody>
              {low.map((p) => (
                <tr key={p._id}>
                  <td className="strong">{p.name}</td>
                  <td className="stock low">
                    {p.stock} {p.unit}
                  </td>
                  <td>{p.reorderLevel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No low-stock products" />
        )}
      </Panel>
    </>
  );
}
function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="metric">
      <p>{label}</p>
      <strong className={warn ? 'warn' : ''}>{value}</strong>
    </div>
  );
}
function Customers({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useCustomersQuery({ limit: 10, page, q });
  const [create, { isLoading: createLoading }] = useCreateCustomerMutation();
  const [update, { isLoading: updateLoading }] = useUpdateCustomerMutation();
  const [remove] = useDeleteCustomerMutation();
  const [editing, setEditing] = useState<Customer | null>(null);
  const [confirm, setConfirm] = useState<Customer | null>(null);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState<CustomerFormValues>({
    name: '',
    email: '',
    phone: '',
    address: '',
    stateCode: '23',
    gstin: '',
  });
  const [formError, setFormError] = useState('');
  const editValues = (c: Customer): CustomerFormValues => ({
    name: c.name,
    email: c.email || '',
    phone: c.phone,
    address: c.address || '',
    stateCode: c.stateCode,
    gstin: c.gstin || '',
  });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const body = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      address: form.address,
      stateCode: form.stateCode,
      gstin: form.gstin || undefined,
    };
    try {
      if (editing) await update({ id: editing._id, body }).unwrap();
      else await create(body).unwrap();
      setEditing(null);
      setShow(false);
      setForm({ name: '', email: '', phone: '', address: '', stateCode: '23', gstin: '' });
    } catch (error) {
      setFormError(errorText(error));
    }
  };
  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Manage customer accounts and GST details"
        action={
          <button
            className="primary"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', email: '', phone: '', address: '', stateCode: '23', gstin: '' });
              setFormError('');
              setShow(true);
            }}
          >
            <Plus size={16} /> Add customer
          </button>
        }
      />
      <Toolbar
        q={q}
        setQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search by name or phone"
      />
      <Panel title="Customer directory" subtitle={`${query.data?.total || 0} active records`}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>GSTIN</th>
                <th>State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((c) => (
                <tr key={c._id}>
                  <td className="strong">
                    <Link to={`/customers/${c._id}`}>{c.name}</Link>
                  </td>
                  <td>
                    {c.phone}
                    <br />
                    <small>{c.email}</small>
                  </td>
                  <td>{c.gstin || '—'}</td>
                  <td>{c.stateCode}</td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => {
                        setEditing(c);
                        setForm(editValues(c));
                        setFormError('');
                        setShow(true);
                      }}
                    >
                      Edit
                    </button>
                    {role === 'admin' && (
                      <button className="text-button danger-text" onClick={() => setConfirm(c)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No customers found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
      {show && (
        <Modal title={editing ? 'Edit customer' : 'Add customer'} onClose={() => setShow(false)}>
          <form onSubmit={save}>
            <MutationError message={formError} />
            <Field
              label="Name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              required
            />
            <Field
              label="Phone"
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
              required
            />
            <Field
              label="Email"
              type="email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
            />
            <Field
              label="GSTIN"
              value={form.gstin}
              onChange={(v) => setForm({ ...form, gstin: v.toUpperCase() })}
              maxLength={15}
            />
            <Field
              label="State code"
              value={form.stateCode}
              onChange={(v) => setForm({ ...form, stateCode: v })}
              pattern="[0-9]{2}"
              required
            />
            <Field
              label="Address"
              value={form.address}
              onChange={(v) => setForm({ ...form, address: v })}
            />
            <Actions onClose={() => setShow(false)} loading={createLoading || updateLoading} />
          </form>
        </Modal>
      )}
      {confirm && (
        <Confirm
          message={`Deactivate ${confirm.name}?`}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            try {
              await remove(confirm._id).unwrap();
              setConfirm(null);
            } catch (error) {
              setConfirm(null);
              window.alert(errorText(error));
            }
          }}
        />
      )}
    </>
  );
}
function Products({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useProductsQuery({ limit: 10, page, q });
  const [create, { isLoading: createLoading }] = useCreateProductMutation();
  const [update, { isLoading: updateLoading }] = useUpdateProductMutation();
  const [remove] = useDeleteProductMutation();
  const [editing, setEditing] = useState<Product | null>(null);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState<ProductCreateValues>({
    name: '',
    sku: '',
    description: '',
    unit: 'Pcs',
    price: 0,
    gstRate: 18,
    reorderLevel: 10,
    openingStock: 0,
  });
  const [formError, setFormError] = useState('');
  const editValues = (p: Product): ProductUpdateValues => ({
    name: p.name,
    description: p.description || '',
    unit: p.unit,
    price: p.price,
    gstRate: p.gstRate,
    reorderLevel: p.reorderLevel,
  });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      if (editing) {
        const body: ProductUpdateValues = {
          name: form.name,
          description: form.description,
          unit: form.unit,
          price: Number(form.price),
          gstRate: Number(form.gstRate),
          reorderLevel: Number(form.reorderLevel),
        };
        await update({ id: editing._id, body }).unwrap();
      } else {
        await create({
          ...form,
          price: Number(form.price),
          reorderLevel: Number(form.reorderLevel),
          openingStock: Number(form.openingStock),
        }).unwrap();
      }
      setEditing(null);
      setShow(false);
      setForm({
        name: '',
        sku: '',
        description: '',
        unit: 'Pcs',
        price: 0,
        gstRate: 18,
        reorderLevel: 10,
        openingStock: 0,
      });
    } catch (error) {
      setFormError(errorText(error));
    }
  };
  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Catalog, pricing and stock controls"
        action={
          role === 'admin' ? (
            <button
              className="primary"
              onClick={() => {
                setEditing(null);
                setFormError('');
                setForm({
                  name: '',
                  sku: '',
                  description: '',
                  unit: 'Pcs',
                  price: 0,
                  gstRate: 18,
                  reorderLevel: 10,
                  openingStock: 0,
                });
                setShow(true);
              }}
            >
              <Plus size={16} /> Add product
            </button>
          ) : undefined
        }
      />
      <Toolbar
        q={q}
        setQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search name or SKU"
      />
      <Panel title="Product catalog" subtitle={`${query.data?.total || 0} active records`}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>GST</th>
                <th>Stock</th>
                <th>Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((p) => (
                <tr key={p._id}>
                  <td className="strong">
                    <Link to={`/products/${p._id}`}>{p.name}</Link>
                  </td>
                  <td>
                    <code>{p.sku}</code>
                  </td>
                  <td>{p.gstRate}%</td>
                  <td className={p.stock <= p.reorderLevel ? 'stock low' : 'stock'}>
                    {p.stock} {p.unit}
                  </td>
                  <td>{money(p.price)}</td>
                  <td>
                    {role === 'admin' && (
                      <>
                        <button
                          className="text-button"
                          onClick={() => {
                            setEditing(p);
                            setForm({ ...editValues(p), sku: p.sku, openingStock: 0 });
                            setFormError('');
                            setShow(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="text-button danger-text"
                          onClick={() => {
                            if (window.confirm(`Deactivate ${p.name}?`))
                              remove(p._id).catch((error) => window.alert(errorText(error)));
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No products found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
      {role === 'admin' && show && (
        <Modal title={editing ? 'Edit product' : 'Add product'} onClose={() => setShow(false)}>
          <form onSubmit={save}>
            <MutationError message={formError} />
            <Field
              label="Product name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              required
            />
            <Field
              label="SKU"
              value={form.sku}
              onChange={(v) => setForm({ ...form, sku: v.toUpperCase() })}
              required
              disabled={!!editing}
            />
            <Field
              label="Description"
              value={form.description}
              onChange={(v) => setForm({ ...form, description: v })}
            />
            <div className="form-row">
              <Field
                label="Price"
                type="number"
                value={String(form.price)}
                onChange={(v) => setForm({ ...form, price: Number(v) })}
                required
              />
              <label>
                Unit
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value as Product['unit'] })}
                >
                  <option>Pcs</option>
                  <option>Kg</option>
                  <option>Box</option>
                </select>
              </label>
            </div>
            <div className="form-row">
              <label>
                GST rate
                <select
                  value={form.gstRate}
                  onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                >
                  {[0, 5, 12, 18, 28].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <Field
                label="Reorder level"
                type="number"
                value={String(form.reorderLevel)}
                onChange={(v) => setForm({ ...form, reorderLevel: Number(v) })}
                required
              />
            </div>
            {!editing && (
              <Field
                label="Opening stock"
                type="number"
                value={String(form.openingStock)}
                onChange={(v) => setForm({ ...form, openingStock: Number(v) })}
              />
            )}
            <Actions onClose={() => setShow(false)} loading={createLoading || updateLoading} />
          </form>
        </Modal>
      )}
    </>
  );
}
function Orders({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const query = useOrdersQuery({ limit: 10, page, q, status });
  const [create, { isLoading: createLoading }] = useCreateOrderMutation();
  const [edit] = useEditOrderMutation();
  const [confirmOrder] = useConfirmOrderMutation();
  const [createInvoice] = useCreateInvoiceMutation();
  const [remove] = useCancelOrderMutation();
  const [form, setForm] = useState<OrderForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const customers = useCustomersQuery({ limit: 100 });
  const products = useProductsQuery({ limit: 100 });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !form ||
      !form.customer ||
      !form.lines.length ||
      form.lines.some((line) => !line.product || line.quantity <= 0)
    ) {
      setFormError('Select a customer and at least one valid product line.');
      return;
    }
    setFormError('');
    try {
      if (editingId) await edit({ id: editingId, body: form }).unwrap();
      else await create(form).unwrap();
      setForm(null);
      setEditingId(null);
    } catch (error) {
      setFormError(errorText(error));
    }
  };
  const startEdit = (o: Order) => {
    setEditingId(o._id);
    setFormError('');
    setForm({
      customer: typeof o.customer === 'object' ? o.customer._id : o.customer,
      placeOfSupply: o.placeOfSupply,
      lines: o.lines.map((line) => ({ product: line.product, quantity: line.quantity })),
    });
  };
  const action = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (error) {
      window.alert(errorText(error));
    }
  };
  return (
    <>
      <PageHeader
        title="Sales orders"
        subtitle="Create, confirm, invoice and cancel orders"
        action={
          <button
            className="primary"
            onClick={() => {
              setEditingId(null);
              setFormError('');
              setForm({ customer: '', placeOfSupply: '23', lines: [{ product: '', quantity: 1 }] });
            }}
          >
            <Plus size={16} /> New order
          </button>
        }
      />
      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input
            placeholder="Search order number"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {['draft', 'confirmed', 'invoiced', 'cancelled'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <Panel title="Order register" subtitle={`${query.data?.total || 0} records`}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((o) => (
                <tr key={o._id}>
                  <td>
                    <Link className="strong" to={`/orders/${o._id}`}>
                      {o.orderNumber || 'Draft'}
                    </Link>
                  </td>
                  <td>{typeof o.customer === 'object' ? o.customer.name : '—'}</td>
                  <td>
                    <Badge status={o.status} />
                  </td>
                  <td>{money(o.total)}</td>
                  <td>
                    {o.status === 'draft' && (
                      <>
                        <button className="text-button" onClick={() => startEdit(o)}>
                          Edit
                        </button>
                        <button
                          className="text-button"
                          onClick={() => action(() => confirmOrder(o._id).unwrap())}
                        >
                          Confirm
                        </button>
                      </>
                    )}
                    {o.status === 'confirmed' && (
                      <button
                        className="text-button"
                        onClick={() => action(() => createInvoice(o._id).unwrap())}
                      >
                        Invoice
                      </button>
                    )}
                    {role === 'admin' && (o.status === 'draft' || o.status === 'confirmed') && (
                      <button
                        className="text-button danger-text"
                        onClick={() =>
                          action(async () => {
                            if (window.confirm('Cancel this order?')) await remove(o._id).unwrap();
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No orders found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
      {form && (
        <Modal
          title={editingId ? 'Edit draft order' : 'Create draft order'}
          onClose={() => {
            setForm(null);
            setEditingId(null);
          }}
        >
          <form onSubmit={submit}>
            <MutationError message={formError} />
            <label>
              Customer
              <select
                required
                value={form.customer}
                onChange={(e) => setForm({ ...form, customer: e.target.value })}
              >
                <option value="">Select customer</option>
                {customers.data?.data.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="Place of supply"
              value={form.placeOfSupply}
              onChange={(v) => setForm({ ...form, placeOfSupply: v })}
              pattern="[0-9]{2}"
              required
            />
            {form.lines.map((line, i) => (
              <div className="form-row" key={i}>
                <label>
                  Product
                  <select
                    required
                    value={line.product}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lines: form.lines.map((x, n) =>
                          n === i ? { ...x, product: e.target.value } : x,
                        ),
                      })
                    }
                  >
                    <option value="">Select product</option>
                    {products.data?.data.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.stock} {p.unit}, {money(p.price)})
                      </option>
                    ))}
                  </select>
                </label>
                <Field
                  label="Qty"
                  type="number"
                  value={String(line.quantity)}
                  onChange={(v) =>
                    setForm({
                      ...form,
                      lines: form.lines.map((x, n) =>
                        n === i ? { ...x, quantity: Number(v) } : x,
                      ),
                    })
                  }
                  required
                />
                <button
                  type="button"
                  className="text-button danger-text"
                  onClick={() => setForm({ ...form, lines: form.lines.filter((_, n) => n !== i) })}
                  disabled={form.lines.length === 1}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="secondary"
              onClick={() =>
                setForm({ ...form, lines: [...form.lines, { product: '', quantity: 1 }] })
              }
            >
              Add line
            </button>
            <Actions
              onClose={() => {
                setForm(null);
                setEditingId(null);
              }}
              loading={createLoading}
            />
          </form>
        </Modal>
      )}
    </>
  );
}
function Inventory() {
  const [low, setLow] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useInventoryQuery({ limit: 10, page, q, lowStock: low });
  const [selected, setSelected] = useState<Product | null>(null);
  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Current stock and product movement"
        action={
          <label className="toggle">
            <input
              type="checkbox"
              checked={low}
              onChange={(e) => {
                setLow(e.target.checked);
                setPage(1);
              }}
            />{' '}
            Low stock only
          </label>
        }
      />
      <Toolbar
        q={q}
        setQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search inventory"
      />
      <Panel title="Stock overview" subtitle="Server-calculated current balances">
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Current stock</th>
                <th>Reorder level</th>
                <th>Ledger</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((p) => (
                <tr key={p._id}>
                  <td className="strong">{p.name}</td>
                  <td>
                    <code>{p.sku}</code>
                  </td>
                  <td className={p.stock <= p.reorderLevel ? 'stock low' : 'stock'}>
                    {p.stock} {p.unit}
                  </td>
                  <td>{p.reorderLevel}</td>
                  <td>
                    <button className="text-button" onClick={() => setSelected(p)}>
                      View ledger
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No inventory found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
      {selected && <Ledger product={selected} close={() => setSelected(null)} />}
    </>
  );
}
function Ledger({ product, close }: { product: Product; close: () => void }) {
  const [page, setPage] = useState(1);
  const q = useLedgerQuery({ productId: product._id, page, limit: 10 });
  const data = (q.data?.data || []) as LedgerRow[];
  return (
    <Modal title={`${product.name} ledger`} onClose={close}>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <StateMessage text={errorText(q.error)} retry={q.refetch} />
      ) : data.length ? (
        <table>
          <thead>
            <tr>
              <th>Change</th>
              <th>Balance</th>
              <th>Reason</th>
              <th>Order</th>
              <th>User</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={`${row.createdAt || ''}-${i}`}>
                <td className={row.change < 0 ? 'stock low' : 'stock'}>
                  {row.change > 0 ? '+' : ''}
                  {row.change}
                </td>
                <td>{row.runningBalance}</td>
                <td>{row.reason}</td>
                <td>{row.order?.orderNumber || '—'}</td>
                <td>{row.createdBy?.name || row.createdBy?.email || '—'}</td>
                <td>{row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div>
          <Empty text="No ledger entries" />
        </div>
      )}
      <Pagination page={page} total={q.data?.total || 0} limit={10} onChange={setPage} />
    </Modal>
  );
}
function Invoices() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useInvoicesQuery({ limit: 10, page, q });
  return (
    <>
      <PageHeader title="Invoices" subtitle="Immutable invoice snapshots" />
      <Toolbar
        q={q}
        setQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search invoice number"
      />
      <Panel title="Invoice register" subtitle={`${query.data?.total || 0} invoices`}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Buyer</th>
                <th>Issued</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((i) => (
                <tr key={i._id}>
                  <td>
                    <Link className="strong" to={`/invoices/${i._id}`}>
                      {i.invoiceNumber}
                    </Link>
                  </td>
                  <td>{i.buyer.name}</td>
                  <td>{new Date(i.issuedAt).toLocaleDateString('en-IN')}</td>
                  <td>{money(i.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No invoices found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
    </>
  );
}
function CustomerDetail() {
  const { id } = useParams();
  const q = useCustomerQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const c = q.data;
  return (
    <>
      <PageHeader
        title={c.name}
        subtitle="Customer details"
        action={
          <Link className="secondary" to="/customers">
            Back
          </Link>
        }
      />
      <Panel title="Account information">
        <div className="detail-grid">
          <p>
            <b>Phone</b>
            <br />
            {c.phone}
          </p>
          <p>
            <b>Email</b>
            <br />
            {c.email || '—'}
          </p>
          <p>
            <b>GSTIN</b>
            <br />
            {c.gstin || '—'}
          </p>
          <p>
            <b>State</b>
            <br />
            {c.stateCode}
          </p>
          <p>
            <b>Address</b>
            <br />
            {c.address || '—'}
          </p>
        </div>
      </Panel>
    </>
  );
}
function ProductDetail() {
  const { id } = useParams();
  const q = useProductQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const p = q.data;
  return (
    <>
      <PageHeader
        title={p.name}
        subtitle="Product details"
        action={
          <Link className="secondary" to="/products">
            Back
          </Link>
        }
      />
      <Panel title={p.sku} subtitle="Stock is server-controlled">
        <div className="detail-grid">
          <p>
            <b>Price</b>
            <br />
            {money(p.price)}
          </p>
          <p>
            <b>GST rate</b>
            <br />
            {p.gstRate}%
          </p>
          <p>
            <b>Unit</b>
            <br />
            {p.unit}
          </p>
          <p>
            <b>Current stock</b>
            <br />
            {p.stock}
          </p>
          <p>
            <b>Reorder level</b>
            <br />
            {p.reorderLevel}
          </p>
        </div>
      </Panel>
    </>
  );
}
function OrderDetail({ role }: { role: Role }) {
  const { id } = useParams();
  const q = useOrderQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const o = q.data;
  return (
    <>
      <PageHeader
        title={o.orderNumber || 'Draft order'}
        subtitle={`Status: ${o.status}`}
        action={
          <Link className="secondary" to="/orders">
            Back to orders
          </Link>
        }
      />
      <Panel
        title="Order details"
        subtitle={typeof o.customer === 'object' ? o.customer.name : 'Customer'}
      >
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Taxable</th>
              <th>Tax</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {o.lines.map((line, i) => (
              <tr key={i}>
                <td>{line.name || line.sku}</td>
                <td>{line.quantity}</td>
                <td>{money(line.unitPrice)}</td>
                <td>{money(line.taxable)}</td>
                <td>{money(line.tax)}</td>
                <td>{money(line.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="totals">
          <p>
            Subtotal <b>{money(o.subtotal)}</b>
          </p>
          <p>
            Tax <b>{money(o.tax)}</b>
          </p>
          <p className="grand">
            Grand total <b>{money(o.total)}</b>
          </p>
        </div>
      </Panel>
      {role === 'sales' && o.status === 'cancelled' && (
        <p className="muted">This order is cancelled.</p>
      )}
    </>
  );
}
function InvoicePdfButton({ invoice }: { invoice: Invoice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { downloadInvoicePdf } = await import('./services/invoicePdf.js');
      downloadInvoicePdf(invoice);
    } catch {
      setError('Unable to create PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="invoice-actions">
      <button className="secondary" onClick={download} disabled={busy}>
        {busy ? 'Preparing PDF…' : 'Download PDF'}
      </button>
      {error && <span className="error">{error}</span>}
    </span>
  );
}
function InvoiceDetail() {
  const { id } = useParams();
  const q = useInvoiceQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const i = q.data;
  return (
    <div className="invoice-print">
      <PageHeader
        title={i.invoiceNumber}
        subtitle="Persisted invoice snapshot"
        action={
          <span className="invoice-actions">
            <InvoicePdfButton invoice={i} />
            <button className="primary" onClick={() => window.print()}>
              <Printer size={16} /> Print invoice
            </button>
          </span>
        }
      />
      <Panel
        title="Shree Traders"
        subtitle={`Issued ${new Date(i.issuedAt).toLocaleDateString('en-IN')}`}
      >
        <div className="invoice-grid">
          <div>
            <b>Seller</b>
            <p>
              {i.seller.name}
              <br />
              {i.seller.address}
              <br />
              State code: {i.seller.stateCode}
            </p>
          </div>
          <div>
            <b>Buyer</b>
            <p>
              {i.buyer.name}
              <br />
              {i.buyer.address}
              <br />
              {i.buyer.gstin || 'No GSTIN'}
              <br />
              State code: {i.buyer.stateCode}
            </p>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>GST</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {i.items.map((x, n) => (
              <tr key={n}>
                <td>{x.name || x.sku}</td>
                <td>{x.quantity}</td>
                <td>{x.gstRate}%</td>
                <td>{money(x.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="totals">
          <p>
            CGST <b>{money(i.cgst)}</b>
          </p>
          <p>
            SGST <b>{money(i.sgst)}</b>
          </p>
          <p>
            IGST <b>{money(i.igst)}</b>
          </p>
          <p className="grand">
            Grand total <b>{money(i.total)}</b>
          </p>
          <p className="words">{i.amountInWords}</p>
        </div>
      </Panel>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}
function NotFound() {
  return <StateMessage text="Page not found" />;
}
export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<Protected />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
