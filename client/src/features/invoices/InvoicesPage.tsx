import { errorText, money } from '../../components/formatters.js';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLazyInvoicesQuery, useInvoicesQuery } from '../../services/api.js';
import type { InvoiceSort, SortOrder } from '../../types/index.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { fetchAllPages, loadExcelExport } from '../../services/exportData.js';
import {
  Empty,
  ExportButton,
  Loading,
  PageHeader,
  Panel,
  Pagination,
  StateMessage,
  SortableHeader,
  TableScroll,
  Toolbar,
} from '../../components/ui.js';

export function Invoices() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<InvoiceSort>();
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const debouncedQ = useDebounce(q);
  const query = useInvoicesQuery(
    { limit: 10, page, q: debouncedQ, sortBy, sortOrder },
    { skip: q !== debouncedQ },
  );
  const [fetchInvoices] = useLazyInvoicesQuery();
  const changeSort = (field: InvoiceSort) => {
    setPage(1);
    if (sortBy === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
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
                  fetchInvoices({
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
          <TableScroll>
            <table>
              <thead>
                <tr>
                  <SortableHeader
                    label="Invoice"
                    field="invoiceNumber"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <th>Buyer</th>
                  <SortableHeader
                    label="Invoice date"
                    field="invoiceDate"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
                  <SortableHeader
                    label="Total"
                    field="total"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={changeSort}
                  />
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
                    <td>{new Date(i.invoiceDate || i.issuedAt).toLocaleDateString('en-IN')}</td>
                    <td>{money(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        ) : (
          <Empty text="No invoices found" />
        )}
        <Pagination page={page} total={query.data?.total || 0} limit={10} onChange={setPage} />
      </Panel>
    </>
  );
}
