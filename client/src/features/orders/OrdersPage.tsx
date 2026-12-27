import { errorText, money } from '../../components/formatters.js';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, FileText, Pencil, Plus, Search, X } from 'lucide-react';
import {
  useCancelOrderMutation,
  useConfirmOrderMutation,
  useCreateInvoiceMutation,
  useCreateOrderMutation,
  useCustomersQuery,
  useEditOrderMutation,
  useLazyOrdersQuery,
  useOrdersQuery,
  useProductsQuery,
} from '../../services/api.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import type { Order, Role } from '../../types/index.js';
import type { OrderSort, SortOrder } from '../../types/index.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { notify } from '../../components/notifications.js';
import {
  Actions,
  Badge,
  Empty,
  ExportButton,
  Field,
  Loading,
  Modal,
  MutationError,
  PageHeader,
  Panel,
  Pagination,
  StateMessage,
  SortableHeader,
  TableScroll,
  Trash2,
} from '../../components/ui.js';
type OrderForm = {
  customer: string;
  placeOfSupply: string;
  lines: Array<{ product: string; quantity: number }>;
};

export function Orders({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<OrderSort>();
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const debouncedQ = useDebounce(q);
  const query = useOrdersQuery(
    { limit: 10, page, q: debouncedQ, status, sortBy, sortOrder },
    { skip: q !== debouncedQ },
  );
  const [fetchOrders] = useLazyOrdersQuery();
  const [create, { isLoading: createLoading }] = useCreateOrderMutation();
  const [edit] = useEditOrderMutation();
  const [confirmOrder] = useConfirmOrderMutation();
  const [createInvoice] = useCreateInvoiceMutation();
  const [remove] = useCancelOrderMutation();
  const [form, setForm] = useState<OrderForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const changeSort = (field: OrderSort) => {
    setPage(1);
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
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
      notify.success(editingId ? 'Order updated.' : 'Order created.');
      setForm(null);
      setEditingId(null);
    } catch (error) {
      const message = errorText(error);
      setFormError(message);
      notify.error(message);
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
  const action = async (fn: () => Promise<unknown>, successMessage: string) => {
    setActionError('');
    try {
      await fn();
      notify.success(successMessage);
    } catch (error) {
      const message = errorText(error);
      setActionError(message);
      notify.error(message);
    }
  };
  return (
    <>
      <PageHeader
        title="Sales orders"
        subtitle="Create, confirm, invoice and cancel orders"
        exportAction={
          <ExportButton
            onExport={async () => {
              const excel = await loadExcelExport();
              await excel.downloadOrders(
                await fetchAllPages((exportPage, limit) =>
                  fetchOrders({
                    page: exportPage,
                    limit,
                    q: debouncedQ,
                    status,
                    sortBy,
                    sortOrder,
                  }).unwrap(),
                ),
              );
            }}
          />
        }
        action={
          <button
            className="primary"
            onClick={() => {
              setEditingId(null);
              setFormError('');
              setActionError('');
              setForm({ customer: '', placeOfSupply: '23', lines: [{ product: '', quantity: 1 }] });
            }}
          >
            <Plus size={16} /> New order
          </button>
        }
      />
      <MutationError message={actionError} />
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
          <TableScroll>
            <table>
              <thead>
                <tr>
                  <SortableHeader
                    label="Order"
                    field="orderNumber"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <th>Customer</th>
                  <SortableHeader
                    label="Created"
                    field="createdAt"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <th>Status</th>
                  <SortableHeader
                    label="Total"
                    field="total"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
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
                    <td>{typeof o.customer === 'object' ? o.customer.name : '\u2014'}</td>
                    <td>
                      {o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : '\u2014'}
                    </td>
                    <td>
                      <Badge status={o.status} />
                    </td>
                    <td>{money(o.total)}</td>
                    <td>
                      {o.status === 'draft' && (
                        <>
                          <button className="text-button" onClick={() => startEdit(o)}>
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            className="text-button"
                            onClick={() =>
                              action(() => confirmOrder(o._id).unwrap(), 'Order confirmed.')
                            }
                          >
                            <Check size={14} aria-hidden="true" />
                            Confirm
                          </button>
                        </>
                      )}
                      {o.status === 'confirmed' && (
                        <button
                          className="text-button"
                          onClick={() =>
                            action(() => createInvoice(o._id).unwrap(), 'Invoice generated.')
                          }
                        >
                          <FileText size={14} aria-hidden="true" />
                          Invoice
                        </button>
                      )}
                      {role === 'admin' && (o.status === 'draft' || o.status === 'confirmed') && (
                        <button
                          className="text-button danger-text"
                          onClick={() => {
                            if (window.confirm('Cancel this order?'))
                              void action(() => remove(o._id).unwrap(), 'Order cancelled.');
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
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
                  min={1}
                  step={1}
                />
                <button
                  type="button"
                  className="text-button danger-text"
                  onClick={() => setForm({ ...form, lines: form.lines.filter((_, n) => n !== i) })}
                  disabled={form.lines.length === 1}
                >
                  <X size={14} aria-hidden="true" />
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
              <Plus size={15} aria-hidden="true" />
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
