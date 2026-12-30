import { useForm } from 'react-hook-form';
import { api } from '../api';
import { FormEnd, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { Choose, Text } from '../shared';

function BusinessForm({ settings: { states, ...values } }) {
  const { register, handleSubmit } = useForm({ defaultValues: values });
  const toast = useToast();
  const { save, busy, error } = useSave(async (v) => { await api.put('/owner/settings', v); toast('Settings saved.'); });
  return (
    <form onSubmit={handleSubmit(save)} className="p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Text label="Business name" required {...register('name')} /><Text label="Phone" {...register('phone')} />
        <div className="sm:col-span-2"><Text label="Address" required {...register('address')} /></div>
        <Text label="GSTIN" hint="Needed for GST bills" maxLength={15} {...register('gstin')} />
        <Choose label="State" options={Object.entries(states).sort((a, b) => a[1].localeCompare(b[1]))} {...register('stateCode')} />
        <Text label="Main courier" required {...register('courier')} />
        <Text label="Tracking number start" hint="Added to tracking numbers for the main courier" {...register('trackingPrefix')} />
        <Text label="Expiry warning (days)" type="number" min="1" max="365" required {...register('warnDays')} />
        <Text label="Note at the bottom of bills" maxLength={300} {...register('invoiceNote')} />
      </div>
      <FormEnd busy={busy} error={error} label="Save settings" />
    </form>
  );
}

function Units() {
  const { data, reload } = useLoad('/owner/units');
  const { register, handleSubmit, reset } = useForm({ defaultValues: { name: '', allowsDecimal: false } });
  const { save, busy, error } = useSave(async (v) => { await api.post('/owner/units', v); reset(); reload(); });
  return (
    <form onSubmit={handleSubmit(save)} className="p-4">
      <p className="mb-4">{data?.map((u) => u.name).join(', ')}</p>
      <Text label="New unit" required maxLength={30} {...register('name')} />
      <label className="mt-3 flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-leaf" {...register('allowsDecimal')} />Allow quantities like 1.5</label>
      <FormEnd busy={busy} error={error} label="Add unit" />
    </form>
  );
}

export default function Settings() {
  const { data, error } = useLoad('/owner/settings');
  const storage = useLoad('/owner/storage').data;
  return (
    <Page title="Settings">
      <Panel title="Business">{data ? <BusinessForm settings={data} /> : <Note>{error || 'Loading…'}</Note>}</Panel>
      <Panel title="Units"><Units /></Panel>
      {storage && <Panel title="Storage"><div className="p-4"><p className="mb-2">{storage.mb} MB used of {storage.limitMb} MB</p><progress className="w-full accent-leaf" value={storage.mb} max={storage.limitMb} /></div></Panel>}
    </Page>
  );
}
