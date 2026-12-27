import { errorText, money } from '../../components/formatters.js';
/** ProductDetailPage.tsx */
import { Link, useParams } from 'react-router-dom';
import { useProductQuery } from '../../services/api.js';
import { Loading, PageHeader, Panel, StateMessage } from '../../components/ui.js';

export function ProductDetail() {
  const { id } = useParams();
  const q = useProductQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const p = q.data;
  return (
    <>
      <PageHeader
        title={p.name}
        subtitle="Product details"
        action={
          <Link className="secondary" to="/products">
            Back
          </Link>
        }
      />
      <Panel title={p.sku} subtitle="Stock is server-controlled">
        <div className="detail-grid">
          <p>
            <b>Price</b>
            <br />
            {money(p.price)}
          </p>
          <p>
            <b>GST rate</b>
            <br />
            {p.gstRate}%
          </p>
          <p>
            <b>Unit</b>
            <br />
            {p.unit}
          </p>
          <p>
            <b>Current stock</b>
            <br />
            {p.stock}
          </p>
          <p>
            <b>Reorder level</b>
            <br />
            {p.reorderLevel}
          </p>
        </div>
      </Panel>
    </>
  );
}
