import { errorText, money } from '../../components/formatters.js';
import { useDashboardQuery } from '../../services/api.js';
import { AlertTriangle, CheckCircle2, CircleDollarSign, Users } from 'lucide-react';
import type { DashboardData } from '../../types/index.js';
import { DashboardCharts } from './DashboardCharts.js';
import {
  Empty,
  Loading,
  Metric,
  PageHeader,
  Panel,
  StateMessage,
  TableScroll,
} from '../../components/ui.js';

export function Dashboard() {
  const q = useDashboardQuery();
  if (q.isLoading) return <Loading />;
  if (q.error) return <StateMessage text={errorText(q.error)} retry={q.refetch} />;
  const d = q.data as DashboardData;
  const low = d.lowStock;
  return (
    <>
      <PageHeader title="Good morning" subtitle={'Here\u2019s the pulse of your business.'} />
      <div className="metrics">
        <Metric
          label="Current-month sales"
          value={money(d.revenue)}
          icon={<CircleDollarSign size={16} aria-hidden="true" />}
        />
        <Metric
          label="Confirmed sales"
          value={String(d.confirmedOrders)}
          icon={<CheckCircle2 size={16} aria-hidden="true" />}
        />
        <Metric
          label="Active customers"
          value={String(d.customers)}
          icon={<Users size={16} aria-hidden="true" />}
        />
        <Metric
          label="Low-stock products"
          value={String(low.length)}
          warn={low.length > 0}
          icon={<AlertTriangle size={16} aria-hidden="true" />}
        />
      </div>
      <DashboardCharts data={d} />
      <Panel title="Low stock" subtitle="Products at or below reorder level">
        {low.length ? (
          <TableScroll>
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
          </TableScroll>
        ) : (
          <Empty text="No low-stock products" />
        )}
      </Panel>
    </>
  );
}
