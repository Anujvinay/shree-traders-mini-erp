import { errorText } from '../../components/formatters.js';
/** CustomerDetailPage.tsx */
import { Link, useParams } from 'react-router-dom';
import { useCustomerQuery } from '../../services/api.js';
import { Loading, PageHeader, Panel, StateMessage } from '../../components/ui.js';

export function CustomerDetail() {
  const { id } = useParams();
  const q = useCustomerQuery(id || '');
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <StateMessage text={errorText(q.error)} />;
  const c = q.data;
  return (
    <>
      <PageHeader
        title={c.name}
        subtitle="Customer details"
        action={
          <Link className="secondary" to="/customers">
            Back
          </Link>
        }
      />
      <Panel title="Account information">
        <div className="detail-grid">
          <p>
            <b>Phone</b>
            <br />
            {c.phone}
          </p>
          <p>
            <b>Email</b>
            <br />
            {c.email || '\u2014'}
          </p>
          <p>
            <b>GSTIN</b>
            <br />
            {c.gstin || '\u2014'}
          </p>
          <p>
            <b>State</b>
            <br />
            {c.stateCode}
          </p>
          <p>
            <b>Address</b>
            <br />
            {c.address || '\u2014'}
          </p>
        </div>
      </Panel>
    </>
  );
}
