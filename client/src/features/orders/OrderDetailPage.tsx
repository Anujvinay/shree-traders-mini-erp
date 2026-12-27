import { errorText, money } from '../../components/formatters.js';
/** OrderDetailPage.tsx */
import { Link, useParams } from 'react-router-dom';
import { useOrderQuery } from '../../services/api.js';
import type { Role } from '../../types/index.js';
import { Loading, PageHeader, Panel, StateMessage } from '../../components/ui.js';

export function OrderDetail({ role }: { role: Role }) {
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
