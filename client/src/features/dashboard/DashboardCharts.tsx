import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardData, Order } from '../../types/index.js';
import { Empty, Panel } from '../../components/ui.js';

const statusOrder: Order['status'][] = ['draft', 'confirmed', 'invoiced', 'cancelled'];
const statusColors = ['#94a3b8', '#22c55e', '#60a5fa', '#ef4444'];

export function DashboardCharts({ data }: { data: DashboardData }) {
  const statusData = statusOrder.map((status) => ({
    status,
    count: data.orderCounts[status] || 0,
  }));
  const topData = data.topProducts.map((item) => ({
    name: item.product?.name || 'Product',
    quantity: item.quantity,
  }));
  const hasStatuses = statusData.some((item) => item.count > 0);

  return (
    <div className="grid-two dashboard-charts">
      <Panel title="Order status distribution" subtitle="All order states">
        {hasStatuses ? (
          <div className="chart" aria-label="Order status distribution chart">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  isAnimationActive={false}
                >
                  {statusData.map((entry, index) => (
                    <Cell key={entry.status} fill={statusColors[index]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
            <ul className="sr-only">
              {statusData.map((item) => (
                <li key={item.status}>
                  {item.status}: {item.count}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <Empty text="No orders recorded yet" />
        )}
      </Panel>
      <Panel title="Top five products" subtitle="Quantity sold in eligible current-month orders">
        {topData.length ? (
          <div className="chart" aria-label="Top five products by quantity sold chart">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={topData} layout="vertical" margin={{ left: 12, right: 20 }}>
                <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="var(--muted)" />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={95}
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="quantity" fill="var(--accent-link)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <ul className="sr-only">
              {topData.map((item) => (
                <li key={item.name}>
                  {item.name}: {item.quantity} units
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <Empty text="No sales recorded this month" />
        )}
      </Panel>
    </div>
  );
}
