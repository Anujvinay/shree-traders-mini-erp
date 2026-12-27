import { errorText, money } from '../../components/formatters.js';
/** InvoicesPage.tsx */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLazyInvoicesQuery, useInvoicesQuery } from '../../services/api.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import {
  Empty,
  ExportButton,
  Loading,
  PageHeader,
  Panel,
  Pagination,
  StateMessage,
  Toolbar,
} from '../../components/ui.js';

export function Invoices() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useInvoicesQuery({ limit: 10, page, q });
  const [fetchInvoices] = useLazyInvoicesQuery();
  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Immutable invoice snapshots"
        exportAction={
          <ExportButton
            onExport={async () => {
              const excel = await loadExcelExport();
              await excel.downloadInvoices(
                await fetchAllPages((exportPage, limit) =>
                  fetchInvoices({ page: exportPage, limit, q }).unwrap(),
                ),
              );
            }}
          />
        }
      />
      <Toolbar
        q={q}
        setQ={(v) => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search invoice number"
      />
      <Panel title="Invoice register" subtitle={`${query.data?.total || 0} invoices`}>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <StateMessage text={errorText(query.error)} retry={query.refetch} />
        ) : query.data?.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Buyer</th>
                <th>Issued</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((i) => (
                <tr key={i._id}>
                  <td>
                    <Link className="strong" to={`/invoices/${i._id}`}>
                      {i.invoiceNumber}
                    </Link>
                  </td>
                  <td>{i.buyer.name}</td>
                  <td>{new Date(i.issuedAt).toLocaleDateString('en-IN')}</td>
                  <td>{money(i.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text="No invoices found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
    </>
  );
}
