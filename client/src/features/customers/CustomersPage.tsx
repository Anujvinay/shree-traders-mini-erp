import { errorText } from '../../components/formatters.js';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import {
  useCreateCustomerMutation,
  useCustomersQuery,
  useDeleteCustomerMutation,
  useLazyCustomersQuery,
  useUpdateCustomerMutation,
} from '../../services/api.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import type { Customer, Role } from '../../types/index.js';
import type { CustomerSort, SortOrder } from '../../types/index.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { notify } from '../../components/notifications.js';
import {
  Actions,
  Confirm,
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
type CustomerFormValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
  stateCode: string;
  gstin: string;
};

export function Customers({ role }: { role: Role }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<CustomerSort>();
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const debouncedQ = useDebounce(q);
  const query = useCustomersQuery(
    { limit: 10, page, q: debouncedQ, sortBy, sortOrder },
    { skip: q !== debouncedQ },
  );
  const [fetchCustomers] = useLazyCustomersQuery();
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
  const [actionError, setActionError] = useState('');
  const changeSort = (field: CustomerSort) => {
    setPage(1);
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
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
      notify.success(editing ? 'Customer updated.' : 'Customer created.');
      setEditing(null);
      setShow(false);
      setForm({ name: '', email: '', phone: '', address: '', stateCode: '23', gstin: '' });
    } catch (error) {
      const message = errorText(error);
      setFormError(message);
      notify.error(message);
    }
  };
  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Manage customer accounts and GST details"
        exportAction={
          <ExportButton
            onExport={async () => {
              const excel = await loadExcelExport();
              await excel.downloadCustomers(
                await fetchAllPages((exportPage, limit) =>
                  fetchCustomers({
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
          <button
            className="primary"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', email: '', phone: '', address: '', stateCode: '23', gstin: '' });
              setFormError('');
              setActionError('');
              setShow(true);
            }}
          >
            <Plus size={16} /> Add customer
          </button>
        }
      />
      <MutationError message={actionError} />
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
          <TableScroll>
            <table>
              <thead>
                <tr>
                  <SortableHeader
                    label="Name"
                    field="name"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <th>Contact</th>
                  <th>GSTIN</th>
                  <th>State</th>
                  <SortableHeader
                    label="Created"
                    field="createdAt"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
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
                    <td>{c.gstin || '\u2014'}</td>
                    <td>{c.stateCode}</td>
                    <td>
                      {c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-IN') : '\u2014'}
                    </td>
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
                        <Pencil size={14} aria-hidden="true" />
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
          </TableScroll>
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
              minLength={7}
              maxLength={20}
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
              pattern="[0-9]{2}[A-Z0-9]{13}"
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
              notify.success('Customer deactivated.');
            } catch (error) {
              setConfirm(null);
              const message = errorText(error);
              setActionError(message);
              notify.error(message);
            }
          }}
        />
      )}
    </>
  );
}
