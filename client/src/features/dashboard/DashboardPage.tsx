import { errorText, money } from '../../components/formatters.js';
/** DashboardPage.tsx */
import { useDashboardQuery } from '../../services/api.js';
import type { Product } from '../../types/index.js';
import { Badge, Empty, Loading, PageHeader, Panel, StateMessage } from '../../components/ui.js';

export function Dashboard() {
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
      <PageHeader title="Good morning" subtitle={'Here\u2019s the pulse of your business.'} />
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
