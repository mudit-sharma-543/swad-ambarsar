import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { api, clean, errorText, query, showDate } from '../api';
import { Button, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { Choose, Pager, Text, useDebounced } from '../shared';

const statuses = [['PENDING', 'Pending'], ['READY', 'Ready for dispatch'], ['DISPATCHED', 'Dispatched'], ['IN_TRANSIT', 'In transit'], ['DELIVERED', 'Delivered'], ['DELAYED', 'Delayed'], ['RETURNED', 'Returned'], ['CANCELLED', 'Cancelled']];

function DeliveryForm({ item, settings, onDone, onClose }) {
  const prefix = settings.trackingPrefix;
  const { register, handleSubmit } = useForm({
    defaultValues: {
      customerName: item.customerName, phone: item.phone ?? '', address: item.address, orderRef: item.orderRef ?? '', courier: item.courier ?? settings.courier,
      trackingNumber: item.trackingNumber ?? '', dispatchDate: item.dispatchDate?.slice(0, 10) ?? '', expectedDate: item.expectedDate?.slice(0, 10) ?? '', status: item.status ?? 'PENDING', remarks: item.remarks ?? '',
    },
  });
  const { save, busy, error } = useSave(async (v) => {
    const n = v.trackingNumber.trim();
    const addPrefix = n && prefix && v.courier === settings.courier && !n.startsWith(prefix);
    const values = clean({ ...v, trackingNumber: addPrefix ? prefix + n : n });
    if (item.id) await api.patch(`/owner/deliveries/${item.id}`, values); else await api.post('/owner/deliveries', values);
    onDone();
  });
  return (
    <Modal title={item.id ? 'Edit delivery' : 'Add delivery'} onClose={onClose}>
      <form onSubmit={handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text label="Customer name" required {...register('customerName')} /><Text label="Phone" {...register('phone')} />
          <div className="sm:col-span-2"><Text label="Address" required {...register('address')} /></div>
          <Text label="Order or bill number" {...register('orderRef')} /><Text label="Courier" required {...register('courier')} />
          <Text label="Tracking number" hint={prefix ? `${prefix} is added at the start for ${settings.courier}.` : undefined} {...register('trackingNumber')} />
          <Choose label="Status" options={statuses} {...register('status')} />
          <Text label="Dispatch date" type="date" {...register('dispatchDate')} /><Text label="Expected delivery" type="date" {...register('expectedDate')} />
          <Text label="Remarks" {...register('remarks')} />
        </div>
        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

export default function Deliveries() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [dispatchDate, setDispatchDate] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const toast = useToast();
  const settings = useLoad('/owner/settings').data;
  const { data, error, reload } = useLoad(query('/owner/deliveries', { search: useDebounced(text.trim()), status, dispatchDate, page }));
  const move = async (d, next) => {
    try { await api.patch(`/owner/deliveries/${d.id}`, { status: next }); toast('Status updated.'); reload(); } catch (e) { toast(errorText(e), true); }
  };
  const all = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);
  return (
    <Page title="Deliveries" action={<Button disabled={!settings} onClick={() => setOpen({})}><Plus size={20} />Add delivery</Button>}>
      <div className="mb-4 flex flex-wrap gap-2">{[['', 'All'], ...statuses].map(([k, label]) => (
        <Button key={k} kind={status === k ? 'main' : 'plain'} aria-pressed={status === k} onClick={() => { setStatus(k); setPage(1); }}>{label} ({k ? data?.counts[k] ?? 0 : all})</Button>
      ))}</div>
      <div className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_200px]">
        <Text label="Search" type="search" placeholder="Tracking number, customer or order" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} />
        <Text label="Dispatch date" type="date" value={dispatchDate} onChange={(e) => { setDispatchDate(e.target.value); setPage(1); }} />
      </div>
      <Panel>
        {!data?.items.length ? <Note>{error || (data ? 'No deliveries found.' : 'Loading…')}</Note> : (
          <table className="table">
            <thead><tr><th>Customer</th><th>Order</th><th>Tracking</th><th>Dispatched</th><th>Status</th><th /></tr></thead>
            <tbody>{data.items.map((d) => (
              <tr key={d.id}><td><strong>{d.customerName}</strong><br />{d.phone}</td><td>{d.orderRef}</td><td>{d.courier}<br />{d.trackingNumber}</td>
                <td>{d.dispatchDate ? <>{showDate(d.dispatchDate)}<br />{d.days} days ago</> : 'Not yet'}</td>
                <td><select aria-label="Status" className="input min-w-44" value={d.status} onChange={(e) => move(d, e.target.value)}>{statuses.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
                <td className="num"><Button kind="plain" disabled={!settings} onClick={() => setOpen(d)}>Edit</Button></td></tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
      <Pager page={page} total={data?.total ?? 0} onPage={setPage} />
      {open && <DeliveryForm item={open} settings={settings} onClose={() => setOpen(null)} onDone={() => { setOpen(null); toast('Delivery saved.'); reload(); }} />}
    </Page>
  );
}
