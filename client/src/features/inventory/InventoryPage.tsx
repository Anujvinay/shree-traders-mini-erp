import { errorText } from '../../components/formatters.js';
/** InventoryPage.tsx */
import { useState } from 'react';
import { useInventoryQuery, useLazyInventoryQuery, useLedgerQuery } from '../../services/api.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import type { Product } from '../../types/index.js';
import {
  Empty,
  ExportButton,
  Loading,
  Modal,
  PageHeader,
  Panel,
  Pagination,
  StateMessage,
  Toolbar,
} from '../../components/ui.js';
type LedgerRow = {
  change: number;
  runningBalance: number;
  reason: string;
  createdAt?: string;
  order?: { orderNumber?: string };
  createdBy?: { name?: string; email?: string };
};

export function Inventory() {
  const [low, setLow] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useInventoryQuery({ limit: 10, page, q, lowStock: low });
  const [fetchInventory] = useLazyInventoryQuery();
  const [selected, setSelected] = useState<Product | null>(null);
  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="Current stock and product movement"
        exportAction={
          <ExportButton
            onExport={async () => {
              const excel = await loadExcelExport();
              await excel.downloadProducts(
                await fetchAllPages((exportPage, limit) =>
                  fetchInventory({ page: exportPage, limit, q, lowStock: low }).unwrap(),
                ),
              );
            }}
          />
        }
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

export function Ledger({ product, close }: { product: Product; close: () => void }) {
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
                <td>{row.order?.orderNumber || '\u2014'}</td>
                <td>{row.createdBy?.name || row.createdBy?.email || '\u2014'}</td>
                <td>
                  {row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '\u2014'}
                </td>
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
