import { errorText, money } from '../../components/formatters.js';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { useInvoiceQuery } from '../../services/api.js';
import type { Invoice } from '../../types/index.js';
import { Loading, PageHeader, Panel, StateMessage, TableScroll } from '../../components/ui.js';
import { notify } from '../../components/notifications.js';

export function InvoicePdfButton({ invoice }: { invoice: Invoice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { downloadInvoicePdf } = await import('../../services/invoicePdf.js');
      downloadInvoicePdf(invoice);
      notify.success('Invoice PDF downloaded.');
    } catch {
      const message = 'Unable to create PDF. Please try again.';
      setError(message);
      notify.error(message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="invoice-actions">
      <button className="secondary" onClick={download} disabled={busy}>
        <Download size={16} aria-hidden="true" />
        {busy ? 'Preparing PDF\u2026' : 'Download PDF'}
      </button>
      {error && <span className="error">{error}</span>}
    </span>
  );
}

export function InvoiceDetail() {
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
        <TableScroll>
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
        </TableScroll>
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
