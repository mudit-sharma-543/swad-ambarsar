import { useState } from 'react';
import { qty, showTime } from '../api';
import { Button, Note, Page, Panel, useLoad } from '../ui';

const names = {
  OPENING: 'Opening stock', STOCK_IN: 'Stock in', STOCK_OUT: 'Stock out',
  EXPIRED: 'Expired', DAMAGED: 'Damaged', DISCARDED: 'Thrown away',
  PURCHASE: 'Purchase', PURCHASE_RETURN: 'Purchase cancelled', SALE: 'Sale', SALE_RETURN: 'Returned by customer',
};

export default function Movements() {
  const [before, setBefore] = useState(null);
  const { data, error } = useLoad(`/owner/movements${before ? `?before=${before}` : ''}`);
  return (
    <Page title="Stock history">
      <Panel>
        {!data?.length ? <Note>{error || (data ? 'No stock entries here.' : 'Loading…')}</Note> : (
          <table className="table">
            <thead><tr><th>Date and time</th><th>Product</th><th>Type</th><th className="num">Change</th><th className="num">Before</th><th className="num">After</th><th>Done by</th><th>Reason</th></tr></thead>
            <tbody>{data.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{showTime(m.operation.createdAt)}</td>
                <td><strong className="font-semibold">{m.product.name}</strong><br /><span className="text-sm text-soft">Batch {m.batch.batchNumber}</span></td>
                <td className="whitespace-nowrap">{names[m.operation.type]}</td>
                <td className={`num font-semibold ${Number(m.change) < 0 ? 'text-red-800' : 'text-leaf'}`}>{Number(m.change) > 0 && '+'}{qty(m.change)}</td>
                <td className="num">{qty(m.previousStock)}</td><td className="num">{qty(m.updatedStock)}</td>
                <td>{m.operation.user.name}</td><td>{m.operation.reason}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
      <div className="flex justify-center gap-3">
        {before && <Button kind="plain" onClick={() => setBefore(null)}>Newest entries</Button>}
        {data?.length === 50 && <Button kind="plain" onClick={() => setBefore(data.at(-1).id)}>Older entries</Button>}
      </div>
    </Page>
  );
}
