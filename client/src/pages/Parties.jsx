import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Printer } from 'lucide-react';
import { api, clean, downloadCsv, query, rupees, showDate, today } from '../api';
import { Button, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { Choose, methods, Pager, Print, Text, useDebounced } from '../shared';

const kinds = {
  OPENING: 'Opening balance', SALE: 'Sale', PAYMENT: 'Payment', CREDIT_NOTE: 'Goods returned', REFUND: 'Refund',
  PURCHASE: 'Purchase', PURCHASE_CANCEL: 'Purchase cancelled', ADJUSTMENT: 'Adjustment',
};
function balanceText(type, value) {
  const n = type === 'CUSTOMER' ? Number(value) : -Number(value);
  if (n === 0) return 'Nothing due';
  if (type === 'CUSTOMER') return n > 0 ? `${rupees(n)} to receive` : `${rupees(-n)} advance`;
  return n > 0 ? `${rupees(n)} to pay` : `${rupees(-n)} paid extra`;
}

function PartyForm({ type, party, states, onDone, onClose }) {
  const isNew = !party.id;
  const { register, handleSubmit } = useForm({
    defaultValues: { name: party.name, phone: party.phone ?? '', address: party.address ?? '', gstin: party.gstin ?? '', stateCode: party.stateCode ?? '03' },
  });
  const { save, busy, error } = useSave(async (v) => {
    if (isNew) await api.post('/owner/parties', { ...clean(v), type });
    else await api.patch(`/owner/parties/${party.id}`, clean(v));
    onDone('Details saved.');
  });
  return (
    <Modal title={`${isNew ? 'Add' : 'Edit'} ${type.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text label="Name" required maxLength={150} {...register('name')} />
          <Text label="Phone" inputMode="tel" maxLength={15} {...register('phone')} />
          <div className="sm:col-span-2"><Text label="Address" maxLength={500} {...register('address')} /></div>
          <Text label="GSTIN (optional)" maxLength={15} {...register('gstin')} />
          <Choose label="State" options={Object.entries(states).sort((a, b) => a[1].localeCompare(b[1]))} {...register('stateCode')} />
          {isNew && <Text label="Opening balance (₹)" hint={type === 'CUSTOMER' ? 'Amount they owe you' : 'Amount you owe them'} type="number" min="0" step="0.01" {...register('opening')} />}
        </div>
        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

function EntryForm({ party, onDone, onClose }) {
  const requestId = useRef(crypto.randomUUID());
  const customer = party.type === 'CUSTOMER';
  const { register, handleSubmit, watch } = useForm({ defaultValues: { kind: 'PAYMENT', date: today(), method: 'CASH', side: customer ? 'debit' : 'credit' } });
  const kind = watch('kind');
  const { save, busy, error } = useSave(async (v) => {
    await api.post(`/owner/parties/${party.id}/entries`, { ...clean(v), requestId: requestId.current });
    onDone('Entry saved.');
  });
  return (
    <Modal title={`New entry: ${party.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit(save)} className="space-y-4">
        <Choose label="Type" options={[['PAYMENT', customer ? 'Payment received' : 'Payment made'], ['ADJUSTMENT', 'Correction']]} {...register('kind')} />
        <Text label="Amount (₹)" type="number" min="0.01" step="0.01" required {...register('amount')} />
        <Text label="Date" type="date" required {...register('date')} />
        {kind === 'PAYMENT'
          ? <Choose key="method" label="Paid by" options={methods} {...register('method')} />
          : <Choose key="side" label="Effect" options={customer ? [['debit', 'Customer owes more'], ['credit', 'Customer owes less']] : [['credit', 'We owe more'], ['debit', 'We owe less']]} {...register('side')} />}
        <Text label={kind === 'PAYMENT' ? 'Note (optional)' : 'Reason'} required={kind !== 'PAYMENT'} maxLength={300} {...register('note')} />
        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

function Statement({ party, onClose, onChange }) {
  const [from, setFrom] = useState(`${today().slice(0, 7)}-01`);
  const [to, setTo] = useState(today());
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  const { data, error, reload } = useLoad(query(`/owner/parties/${party.id}/statement`, { from, to }));
  const table = data && (
    <>
      <p>Opening: <strong>{balanceText(party.type, data.opening)}</strong></p>
      <table className="table">
        <thead><tr><th>Date</th><th>Details</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
        <tbody>{data.rows.map((r) => (
          <tr key={r.id}><td>{showDate(r.date)}</td><td>{kinds[r.kind]} {r.reference} {r.note}</td>
            <td className="num">{Number(r.debit) ? rupees(r.debit) : ''}</td><td className="num">{Number(r.credit) ? rupees(r.credit) : ''}</td></tr>
        ))}</tbody>
      </table>
      <p className="mt-3 text-lg">Closing: <strong>{balanceText(party.type, data.closing)}</strong></p>
    </>
  );
  const download = () => downloadCsv(`statement-${party.id}.csv`, [
    ['Date', 'Type', 'Reference', 'Note', 'Debit', 'Credit', 'Balance'],
    ...data.rows.map((r) => [r.date.slice(0, 10), kinds[r.kind], r.reference, r.note, r.debit, r.credit, r.balance]),
  ]);
  return (
    <Modal title={party.name} onClose={onClose}>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Text label="From" type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <Text label="To" type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
      </div>
      <div className="overflow-x-auto">{table || <Note>{error || 'Loading…'}</Note>}</div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => setAdding(true)}>Add payment</Button>
        <Button kind="plain" disabled={!data} onClick={() => window.print()}><Printer size={20} />Print or PDF</Button>
        <Button kind="plain" disabled={!data} onClick={download}>Excel (CSV)</Button>
      </div>
      {table && <Print><h1 className="text-xl font-bold">Swad Ambarsar</h1><p>Account of {party.name}, {showDate(from)} to {showDate(to)}</p>{table}</Print>}
      {adding && <EntryForm party={party} onClose={() => setAdding(false)} onDone={(m) => { setAdding(false); toast(m); reload(); onChange(); }} />}
    </Modal>
  );
}

export default function Parties({ type }) {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const toast = useToast();
  const search = useDebounced(text.trim());
  const states = useLoad('/owner/settings').data?.states;
  const { data, error, reload } = useLoad(query('/owner/parties', { type, search, page }));
  const word = type === 'CUSTOMER' ? 'customer' : 'supplier';
  return (
    <Page title={type === 'CUSTOMER' ? 'Customers' : 'Suppliers'} action={<Button disabled={!states} onClick={() => setOpen({ view: 'form', party: {} })}><Plus size={20} />Add {word}</Button>}>
      <input className="input mb-4" type="search" aria-label="Search" placeholder="Search name or phone" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} />
      <Panel>
        {!data?.items.length ? <Note>{error || (data ? `No ${word}s found.` : 'Loading…')}</Note> : (
          <table className="table">
            <thead><tr><th>Name</th><th>Phone</th><th className="num">Balance</th><th /></tr></thead>
            <tbody>{data.items.map((p) => (
              <tr key={p.id}><td className="font-semibold">{p.name}</td><td>{p.phone}</td><td className="num">{balanceText(type, p.balance)}</td>
                <td className="num space-x-2"><Button onClick={() => setOpen({ view: 'statement', party: p })}>Account</Button>
                  <Button kind="plain" disabled={!states} onClick={() => setOpen({ view: 'form', party: p })}>Edit</Button></td></tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
      <Pager page={page} total={data?.total ?? 0} onPage={setPage} />
      {open?.view === 'form' && <PartyForm type={type} party={open.party} states={states} onClose={() => setOpen(null)} onDone={(m) => { setOpen(null); toast(m); reload(); }} />}
      {open?.view === 'statement' && <Statement party={open.party} onClose={() => setOpen(null)} onChange={reload} />}
    </Page>
  );
}
