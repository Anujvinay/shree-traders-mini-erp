import { errorText, money } from '../../components/formatters.js';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOrderAuditQuery, useOrderQuery } from '../../services/api.js';
import type { Role } from '../../types/index.js';
import {
  Loading,
  PageHeader,
  Panel,
  Pagination,
  StateMessage,
  TableScroll,
} from '../../components/ui.js';

export function OrderDetail({ role }: { role: Role }) {
  const { id } = useParams();
  const [auditPage, setAuditPage] = useState(1);
  const q = useOrderQuery(id || '');
  const auditLimit = 20;
  const audit = useOrderAuditQuery(
    { id: id || '', page: auditPage, limit: auditLimit },
    { skip: !id },
  );
  useEffect(() => {
    setAuditPage(1);
  }, [id]);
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
        <TableScroll>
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
        </TableScroll>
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
      <Panel title="Order history" subtitle="Server-recorded lifecycle events">
        {audit.isLoading && <Loading />}
        {audit.error && <StateMessage text={errorText(audit.error)} />}
        {!audit.isLoading && !audit.error && audit.data?.data.length === 0 && (
          <p className="muted">No history recorded.</p>
        )}
        {!audit.isLoading && !audit.error && audit.data?.data.length ? (
          <div>
            <TableScroll>
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Transition</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.data.data.map((event) => (
                    <tr key={event._id}>
                      <td>{event.action.replace('ORDER_', '')}</td>
                      <td>{event.actor.name}</td>
                      <td>
                        {event.previousStatus || '—'} → {event.resultingStatus || '—'}
                      </td>
                      <td>{new Date(event.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <div aria-label="Order audit history pagination">
              <Pagination
                page={audit.data.page}
                total={audit.data.total}
                limit={audit.data.limit}
                onChange={setAuditPage}
              />
            </div>
          </div>
        ) : null}
      </Panel>
      {role === 'sales' && o.status === 'cancelled' && (
        <p className="muted">This order is cancelled.</p>
      )}
    </>
  );
}
