import { errorText, money } from '../../components/formatters.js';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import {
  useCreateProductMutation,
  useDeleteProductMutation,
  useLazyProductsQuery,
  useProductsQuery,
  useUpdateProductMutation,
} from '../../services/api.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import type { Product, Role } from '../../types/index.js';
import type { ProductSort, SortOrder } from '../../types/index.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { notify } from '../../components/notifications.js';
import {
  Actions,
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
  Toolbar,
  Trash2,
} from '../../components/ui.js';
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

export function Products({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<ProductSort>();
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const debouncedQ = useDebounce(q);
  const query = useProductsQuery(
    { limit: 10, page, q: debouncedQ, sortBy, sortOrder },
    { skip: q !== debouncedQ },
  );
  const [fetchProducts] = useLazyProductsQuery();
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
  const [actionError, setActionError] = useState('');
  const changeSort = (field: ProductSort) => {
    setPage(1);
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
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
      notify.success(editing ? 'Product updated.' : 'Product created.');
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
      const message = errorText(error);
      setFormError(message);
      notify.error(message);
    }
  };
  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Catalog, pricing and stock controls"
        exportAction={
          <ExportButton
            onExport={async () => {
              const excel = await loadExcelExport();
              await excel.downloadProducts(
                await fetchAllPages((exportPage, limit) =>
                  fetchProducts({
                    page: exportPage,
                    limit,
                    q: debouncedQ,
                    sortBy,
                    sortOrder,
                  }).unwrap(),
                ),
              );
            }}
          />
        }
        action={
          role === 'admin' ? (
            <button
              className="primary"
              onClick={() => {
                setEditing(null);
                setFormError('');
                setActionError('');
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
      <MutationError message={actionError} />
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
          <TableScroll>
            <table>
              <thead>
                <tr>
                  <SortableHeader
                    label="Product"
                    field="name"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <SortableHeader
                    label="SKU"
                    field="sku"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <th>GST</th>
                  <SortableHeader
                    label="Stock"
                    field="stock"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <SortableHeader
                    label="Price"
                    field="price"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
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
                            <Pencil size={14} aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            className="text-button danger-text"
                            onClick={() => {
                              if (window.confirm(`Deactivate ${p.name}?`))
                                remove(p._id)
                                  .unwrap()
                                  .then(() => notify.success('Product deactivated.'))
                                  .catch((error) => {
                                    const message = errorText(error);
                                    setActionError(message);
                                    notify.error(message);
                                  });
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
          </TableScroll>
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
                min={0}
                step={0.01}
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
                min={0}
                step={1}
              />
            </div>
            {!editing && (
              <Field
                label="Opening stock"
                type="number"
                value={String(form.openingStock)}
                onChange={(v) => setForm({ ...form, openingStock: Number(v) })}
                min={0}
                step={1}
              />
            )}
            <Actions onClose={() => setShow(false)} loading={createLoading || updateLoading} />
          </form>
        </Modal>
      )}
    </>
  );
}
