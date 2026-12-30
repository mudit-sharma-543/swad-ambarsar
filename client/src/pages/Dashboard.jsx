import { Link } from 'react-router';
import { qty, rupees } from '../api';
import { Note, Page, Panel, useLoad } from '../ui';

export default function Dashboard() {
  const { data, error } = useLoad('/owner/dashboard');
  if (!data) return <Note>{error || 'Loading…'}</Note>;
  const tasks = [
    [data.expired, 'expired batches to remove', 'text-red-900'],
    [data.within7, 'batches expiring within 7 days', 'text-red-700'],
    [data.within30, `batches expiring within ${data.warnDays} days`, 'text-amber-800'],
    [data.waiting, 'stock entries waiting for your check', 'text-leaf'],
  ].filter(([count]) => count > 0);
  return (
    <Page title="Dashboard">
      <p className="mb-6 text-lg">
        Stock worth <strong>{rupees(data.stockValue)}</strong> at purchase price, across <strong>{data.products}</strong> products.
      </p>
      <Panel title="Needs your attention">
        {tasks.length === 0 && <Note>Nothing urgent today.</Note>}
        {tasks.map(([count, label, color]) => (
          <Link key={label} to="/expiry" className="flex min-h-14 items-center gap-4 border-t border-line px-4 first-of-type:border-0 hover:bg-paper">
            <strong className={`w-12 text-right text-2xl ${color}`}>{count}</strong>{label}
          </Link>
        ))}
      </Panel>
      <Panel title="Low stock">
        {data.lowStock.length === 0 ? <Note>No product is below its minimum stock.</Note> : (
          <table className="table">
            <thead><tr><th>Product</th><th className="num">In stock</th><th className="num">Minimum</th></tr></thead>
            <tbody>{data.lowStock.map((p) => (
              <tr key={p.id}><td>{p.name}</td><td className="num font-semibold">{qty(p.stockQty)} {p.unit}</td><td className="num">{qty(p.minStock)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
    </Page>
  );
}
