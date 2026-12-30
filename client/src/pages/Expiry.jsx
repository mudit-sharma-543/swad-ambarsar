import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Download } from 'lucide-react';
import { api, clean, downloadCsv, qty, rupees, showDate, showTime, today } from '../api';
import { Button, Field, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';

const colors = {
  EXPIRED: 'bg-red-950 text-white', RED: 'bg-red-600 text-white', ORANGE: 'bg-orange-200 text-orange-950',
  YELLOW: 'bg-yellow-200 text-yellow-950', GREEN: 'bg-green-100 text-green-950',
};
const daysText = (d) => (d < 0 ? `Expired ${-d} days ago` : d === 0 ? 'Expires today' : `${d} days left`);
const filters = {
  'Next 30 days': (b) => b.daysLeft >= 0 && b.daysLeft <= 30,
  'Next 15 days': (b) => b.daysLeft >= 0 && b.daysLeft <= 15,
  'Next 7 days': (b) => b.daysLeft >= 0 && b.daysLeft <= 7,
  'This month': (b) => b.expiryDate.startsWith(today().slice(0, 7)),
  Expired: (b) => b.daysLeft < 0,
  All: () => true,
};

function CheckBatch({ batch, onDone, onClose }) {
  const { register, handleSubmit } = useForm({ defaultValues: { purchasePrice: batch.purchasePrice, batchNumber: batch.batchNumber } });
  const { save, busy, error } = useSave(async (values) => {
    await api.post(`/owner/batches/${batch.id}/confirm`, clean(values));
    onDone('Stock checked. It can now be sold.');
  });
  return (
    <Modal title={`Check stock: ${batch.product.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit(save)} className="space-y-4">
        <p>{qty(batch.qtyRemaining)} {batch.product.unit.name}, added {showTime(batch.receivedAt)}</p>
        <p className="text-soft">Bought from a supplier? Complete it from Purchases instead.</p>
        <Field label="Expiry date"><input className="input" type="date" required {...register('expiryDate')} /></Field>
        <Field label="Batch number"><input className="input" maxLength={60} {...register('batchNumber')} /></Field>
        <Field label="Purchase price (₹)"><input className="input" type="number" min="0" step="0.01" required {...register('purchasePrice')} /></Field>
        <FormEnd busy={busy} error={error} label="Confirm stock" />
      </form>
    </Modal>
  );
}

function RemoveStock({ batch, onDone, onClose }) {
  const requestId = useRef(crypto.randomUUID());
  const { register, handleSubmit } = useForm({
    defaultValues: { type: batch.daysLeft < 0 ? 'EXPIRED' : 'DAMAGED', quantity: batch.quantity },
  });
  const { save, busy, error } = useSave(async (values) => {
    const { data } = await api.post('/owner/stock', {
      ...values, requestId: requestId.current, productId: batch.productId, batchId: batch.batchId,
    });
    onDone(data.alreadySaved ? 'This entry was already saved.' : 'Stock removed and recorded.');
  });
  return (
    <Modal title={`Remove stock: ${batch.product}`} onClose={onClose}>
      <form onSubmit={handleSubmit(save)} className="space-y-4">
        <p>Batch {batch.batchNumber}: {qty(batch.quantity)} {batch.unit}</p>
        <Field label="Why?">
          <select className="input" {...register('type')}><option value="EXPIRED">Expired</option><option value="DAMAGED">Damaged</option><option value="DISCARDED">Thrown away</option></select>
        </Field>
        <Field label="Quantity"><input className="input" type="number" min="0" step="0.001" max={batch.quantity} required {...register('quantity')} /></Field>
        <Field label="Reason"><input className="input" required maxLength={200} {...register('reason')} /></Field>
        <FormEnd busy={busy} error={error} label="Remove stock" />
      </form>
    </Modal>
  );
}

export default function Expiry() {
  const waiting = useLoad('/owner/batches/waiting');
  const list = useLoad('/owner/expiry?days=730');
  const [filter, setFilter] = useState('Next 30 days');
  const [open, setOpen] = useState(null);
  const toast = useToast();
  const rows = (list.data ?? []).filter(filters[filter]);
  const close = () => setOpen(null);
  const done = (message) => { close(); toast(message); waiting.reload(); list.reload(); };
  const download = () => downloadCsv('expiry-report.csv', [
    ['Product', 'Category', 'Batch', 'Quantity', 'Unit', 'Expiry date', 'Days left', 'Purchase price', 'Stock value'],
    ...rows.map((b) => [b.product, b.category, b.batchNumber, b.quantity, b.unit, b.expiryDate, b.daysLeft, b.purchasePrice, b.value]),
  ]);
  return (
    <Page title="Expiry" action={<Button kind="plain" disabled={!rows.length} onClick={download}><Download size={20} />Download report</Button>}>
      {waiting.error && <Note>{waiting.error}</Note>}
      {waiting.data?.length > 0 && (
        <Panel title="Waiting for your check">
          <table className="table"><tbody>{waiting.data.map((b) => (
            <tr key={b.id}>
              <td className="font-semibold">{b.product.name}</td><td>{qty(b.qtyRemaining)} {b.product.unit.name}</td>
              <td>{showTime(b.receivedAt)}</td><td className="num"><Button onClick={() => setOpen({ view: 'check', batch: b })}>Add expiry date</Button></td>
            </tr>
          ))}</tbody></table>
        </Panel>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.keys(filters).map((name) => (
          <Button key={name} kind={filter === name ? 'main' : 'plain'} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</Button>
        ))}
      </div>
      <Panel>
        {rows.length === 0 ? <Note>{list.error || (list.data ? 'No batches here.' : 'Loading…')}</Note> : (
          <>
            <p className="px-4 py-3">Stock value: <strong>{rupees(rows.reduce((sum, b) => sum + Number(b.value), 0))}</strong></p>
            <table className="table">
              <thead><tr><th>Product</th><th>Batch</th><th>Expiry date</th><th>Status</th><th className="num">Quantity</th><th className="num">Value</th><th /></tr></thead>
              <tbody>{rows.map((b) => (
                <tr key={b.batchId}>
                  <td><strong className="font-semibold">{b.product}</strong><br /><span className="text-sm text-soft">{b.category}</span></td>
                  <td>{b.batchNumber}</td><td className="whitespace-nowrap">{showDate(b.expiryDate)}</td>
                  <td><span className={`rounded px-2 py-1 text-sm font-semibold whitespace-nowrap ${colors[b.status]}`}>{daysText(b.daysLeft)}</span></td>
                  <td className="num">{qty(b.quantity)} {b.unit}</td><td className="num">{rupees(b.value)}</td>
                  <td className="num"><Button kind="plain" onClick={() => setOpen({ view: 'remove', batch: b })}>Remove</Button></td>
                </tr>
              ))}</tbody>
            </table>
          </>
        )}
      </Panel>
      {open?.view === 'check' && <CheckBatch batch={open.batch} onDone={done} onClose={close} />}
      {open?.view === 'remove' && <RemoveStock batch={open.batch} onDone={done} onClose={close} />}
    </Page>
  );
}
