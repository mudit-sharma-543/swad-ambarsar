import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, clean, errorText, qty, query, rupees, showDate, showTime, today } from '../api';
import { Button, FormEnd, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { Choose, methods, Pager, PartyPicker, ProductPicker, Text, useDebounced } from '../shared';

function NewPurchase({ onDone, onBack }) {
  const waiting = useLoad('/owner/batches/waiting').data ?? [];
  const [supplier, setSupplier] = useState(null);
  const [head, setHead] = useState({ invoiceNumber: '', date: today(), paid: '', method: 'CASH', remarks: '' });
  const [items, setItems] = useState([]);
  const set = (key) => (e) => setHead({ ...head, [key]: e.target.value });
  const change = (rowId, values) => setItems(items.map((i) => (i.rowId === rowId ? { ...i, ...values } : i)));
  const add = (p) => setItems((old) => [...old, { rowId: crypto.randomUUID(), product: p, quantity: '', price: p.purchasePrice, gstRate: p.gstRate, expiryDate: '', mfgDate: '', batchNumber: '', waitingBatchId: '' }]);
  const total = items.reduce((s, i) => s + Number(i.quantity) * Number(i.price) * (1 + Number(i.gstRate) / 100), 0);
  const { save, busy, error } = useSave(async () => {
    await api.post('/owner/purchases', {
      ...clean(head), supplierId: supplier.id,
      items: items.map(({ rowId, product, ...i }) => ({ ...clean(i), productId: product.id })),
    });
    onDone();
  });
  return (
    <Page title="New purchase" action={<Button kind="plain" onClick={onBack}>Back</Button>}>
      <form onSubmit={(e) => { e.preventDefault(); if (supplier && items.length) save(); }}>
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          <PartyPicker type="SUPPLIER" value={supplier} onPick={setSupplier} />
          <Text label="Supplier bill number" required maxLength={60} value={head.invoiceNumber} onChange={set('invoiceNumber')} />
          <Text label="Purchase date" type="date" required value={head.date} onChange={set('date')} />
        </div>
        <ProductPicker onPick={add} />
        <div className="my-5 space-y-4">
          {items.map((i) => {
            const scanned = waiting.filter((b) => b.productId === i.product.id);
            const on = (key) => ({ value: i[key], onChange: (e) => change(i.rowId, { [key]: e.target.value }) });
            return (
              <div key={i.rowId} className="rounded-md border border-line bg-white p-4">
                <div className="mb-3 flex items-center justify-between"><strong>{i.product.name}</strong><Button kind="plain" onClick={() => setItems(items.filter((x) => x !== i))}>Remove</Button></div>
                {scanned.length > 0 && (
                  <div className="mb-3"><Choose label="Did staff already scan this stock in?" value={i.waitingBatchId}
                    options={[['', 'No, add new stock'], ...scanned.map((b) => [b.id, `Yes: ${qty(b.qtyReceived)} ${b.product.unit.name}, ${showTime(b.receivedAt)}`])]}
                    onChange={(e) => { const b = scanned.find((x) => String(x.id) === e.target.value); change(i.rowId, { waitingBatchId: e.target.value, quantity: b ? b.qtyReceived : '' }); }} /></div>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  <Text label={`Quantity (${i.product.unit.name})`} type="number" min="0" step={i.product.unit.allowsDecimal ? '0.001' : '1'} required readOnly={Boolean(i.waitingBatchId)} {...on('quantity')} />
                  <Text label="Price before GST (₹)" type="number" min="0" step="0.01" required {...on('price')} />
                  <Text label="GST (%)" type="number" min="0" max="100" step="0.01" required {...on('gstRate')} />
                  <Text label="Expiry date" type="date" required={i.product.tracksExpiry} {...on('expiryDate')} />
                  <Text label="Made on (optional)" type="date" {...on('mfgDate')} />
                  <Text label="Batch number (optional)" maxLength={60} {...on('batchNumber')} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Text label="Paid now (₹)" type="number" min="0" step="0.01" value={head.paid} onChange={set('paid')} />
          <Choose label="Paid by" options={methods} value={head.method} onChange={set('method')} />
          <Text label="Remarks" maxLength={500} value={head.remarks} onChange={set('remarks')} />
        </div>
        <p className="mt-5 text-xl">Total: <strong>{rupees(total)}</strong></p>
        {(!supplier || !items.length) && <p className="mt-2 text-soft">Choose a supplier and add at least one product.</p>}
        <FormEnd busy={busy || !supplier || !items.length} error={error} label="Save purchase" />
      </form>
    </Page>
  );
}

export default function Purchases() {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const toast = useToast();
  const { data, error, reload } = useLoad(query('/owner/purchases', { search: useDebounced(text.trim()), page }));
  const cancel = async (p) => {
    if (!window.confirm(`Cancel purchase ${p.invoiceNumber}? Its stock will be removed.`)) return;
    try { await api.post(`/owner/purchases/${p.id}/cancel`); toast('Purchase cancelled.'); reload(); } catch (e) { toast(errorText(e), true); }
  };
  if (adding) return <NewPurchase onBack={() => setAdding(false)} onDone={() => { setAdding(false); toast('Purchase saved and stock added.'); reload(); }} />;
  return (
    <Page title="Purchases" action={<Button onClick={() => setAdding(true)}><Plus size={20} />New purchase</Button>}>
      <input className="input mb-4" type="search" aria-label="Search" placeholder="Search supplier or bill number" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} />
      <Panel>
        {!data?.items.length ? <Note>{error || (data ? 'No purchases found.' : 'Loading…')}</Note> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Supplier</th><th>Bill</th><th>Items</th><th className="num">Total</th><th className="num">Paid with bill</th><th /></tr></thead>
            <tbody>{data.items.map((p) => (
              <tr key={p.id} className={p.cancelled ? 'text-soft' : ''}><td>{showDate(p.date)}</td><td className="font-semibold">{p.supplier.name}</td><td>{p.invoiceNumber}</td>
                <td>{p.items.map((i) => `${i.name} × ${qty(i.quantity)}`).join(', ')}</td><td className="num">{rupees(p.total)}</td><td className="num">{rupees(p.paid)}</td>
                <td className="num">{p.cancelled ? 'Cancelled' : <Button kind="plain" onClick={() => cancel(p)}>Cancel</Button>}</td></tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
      <Pager page={page} total={data?.total ?? 0} onPage={setPage} />
    </Page>
  );
}
