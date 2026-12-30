
import { useForm } from 'react-hook-form';
import {
  Building2,
  Truck,
  ReceiptText,
  Package,
  Plus,
  Database,
  HardDrive,
  Scale,
} from 'lucide-react';

import { api } from '../api';

import {
  Button,
  FormEnd,
  Note,
  Page,
  Panel,
  useLoad,
  useSave,
  useToast,
} from '../ui';

import { Choose, Text } from '../shared';

function SectionHeader({ icon: Icon, title, description }) {
  return (
    <div className="flex items-start gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-paper text-forest">
        <Icon size={21} />
      </div>

      <div>
        <h3 className="font-semibold text-ink">
          {title}
        </h3>

        <p className="mt-1 text-sm text-soft">
          {description}
        </p>
      </div>
    </div>
  );
}

function BusinessForm({ settings: { states, ...values } }) {
  const { register, handleSubmit } = useForm({
    defaultValues: values,
  });

  const toast = useToast();

  const { save, busy, error } = useSave(async (v) => {
    await api.put('/owner/settings', v);
    toast('Settings saved.');
  });

  return (
    <form onSubmit={handleSubmit(save)} className="p-4 sm:p-5">
      <div className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <Building2 size={17} className="text-forest" />

          <h4 className="text-sm font-semibold text-ink">
            Business information
          </h4>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Business name"
            required
            placeholder="Enter business name"
            {...register('name')}
          />

          <Text
            label="Phone"
            placeholder="Business phone number"
            {...register('phone')}
          />

          <div className="sm:col-span-2">
            <Text
              label="Address"
              required
              placeholder="Enter business address"
              {...register('address')}
            />
          </div>

          <Text
            label="GSTIN"
            hint="Needed for GST bills"
            maxLength={15}
            placeholder="Enter GSTIN"
            {...register('gstin')}
          />

          <Choose
            label="State"
            options={Object.entries(states).sort(
              (a, b) => a[1].localeCompare(b[1])
            )}
            {...register('stateCode')}
          />
        </div>
      </div>

      <div className="mb-6 border-t border-line pt-5">
        <div className="mb-4 flex items-center gap-2">
          <Truck size={17} className="text-forest" />

          <h4 className="text-sm font-semibold text-ink">
            Delivery settings
          </h4>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Main courier"
            required
            placeholder="Courier name"
            {...register('courier')}
          />

          <Text
            label="Tracking number start"
            hint="Added to tracking numbers for the main courier"
            placeholder="Optional prefix"
            {...register('trackingPrefix')}
          />
        </div>
      </div>

      <div className="mb-6 border-t border-line pt-5">
        <div className="mb-4 flex items-center gap-2">
          <ReceiptText size={17} className="text-forest" />

          <h4 className="text-sm font-semibold text-ink">
            Billing and expiry settings
          </h4>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Expiry warning (days)"
            type="number"
            min="1"
            max="365"
            required
            {...register('warnDays')}
          />

          <Text
            label="Note at the bottom of bills"
            maxLength={300}
            placeholder="Thank you for shopping with us!"
            {...register('invoiceNote')}
          />
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <FormEnd
          busy={busy}
          error={error}
          label="Save settings"
        />
      </div>
    </form>
  );
}

function Units() {
  const { data, reload } = useLoad('/owner/units');

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      name: '',
      allowsDecimal: false,
    },
  });

  const { save, busy, error } = useSave(async (v) => {
    await api.post('/owner/units', v);
    reset();
    reload();
  });

  return (
    <form
      onSubmit={handleSubmit(save)}
      className="p-4 sm:p-5"
    >
      <div className="mb-5">
        <p className="mb-3 text-sm font-medium text-ink">
          Available units
        </p>

        {!data ? (
          <p className="text-sm text-soft">
            Loading units…
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.map((u) => (
              <span
                key={u.id}
                className="rounded-lg border border-line bg-paper px-3 py-2 text-sm font-medium text-ink"
              >
                {u.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-line bg-paper p-4">
        <div className="mb-4 flex items-center gap-2">
          <Plus size={17} className="text-forest" />

          <h4 className="font-semibold text-ink">
            Add a new unit
          </h4>
        </div>

        <Text
          label="Unit name"
          required
          maxLength={30}
          placeholder="e.g. Dozen, Bottle, Tray"
          {...register('name')}
        />

        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-white p-3">
          <input
            type="checkbox"
            className="size-5 accent-leaf"
            {...register('allowsDecimal')}
          />

          <div>
            <p className="text-sm font-medium text-ink">
              Allow decimal quantities
            </p>

            <p className="mt-1 text-xs text-soft">
              Enable quantities such as 1.5 or 2.25.
            </p>
          </div>
        </label>

        <FormEnd
          busy={busy}
          error={error}
          label="Add unit"
        />
      </div>
    </form>
  );
}

function Storage() {
  const { data, error } = useLoad('/owner/storage');

  if (!data) {
    return (
      <Note>
        {error || 'Loading storage information…'}
      </Note>
    );
  }

  const percentage = data.limitMb > 0
    ? Math.min(
        100,
        (Number(data.mb) / Number(data.limitMb)) * 100
      )
    : 0;

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-paper p-4">
          <div className="mb-2 flex items-center gap-2 text-soft">
            <Database size={17} />

            <span className="text-sm">
              Storage used
            </span>
          </div>

          <p className="text-2xl font-bold text-ink">
            {data.mb} MB
          </p>
        </div>

        <div className="rounded-xl border border-line bg-paper p-4">
          <div className="mb-2 flex items-center gap-2 text-soft">
            <HardDrive size={17} />

            <span className="text-sm">
              Storage limit
            </span>
          </div>

          <p className="text-2xl font-bold text-ink">
            {data.limitMb} MB
          </p>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink">
          Storage consumption
        </p>

        <p className="text-sm font-semibold text-forest">
          {percentage.toFixed(2)}%
        </p>
      </div>

      <div
        className="h-3 overflow-hidden rounded-full bg-paper"
        role="progressbar"
        aria-label="Storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Number(percentage.toFixed(2))}
      >
        <div
          className="h-full rounded-full bg-leaf transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-3 text-xs text-soft">
        {Math.max(0, Number(data.limitMb) - Number(data.mb)).toFixed(2)} MB remaining
      </p>
    </div>
  );
}

export default function Settings() {
  const { data, error } = useLoad('/owner/settings');

  return (
    <Page title="Settings">
      <div className="space-y-5">
        <Panel>
          <SectionHeader
            icon={Building2}
            title="Business settings"
            description="Manage your business details, delivery preferences and billing information."
          />

          {data ? (
            <BusinessForm settings={data} />
          ) : (
            <div className="p-5">
              <Note>{error || 'Loading settings…'}</Note>
            </div>
          )}
        </Panel>

        <Panel>
          <SectionHeader
            icon={Scale}
            title="Units"
            description="Manage the measurement units available when creating products."
          />

          <Units />
        </Panel>

        <Panel>
          <SectionHeader
            icon={Package}
            title="Storage"
            description="Monitor your current storage consumption."
          />

          <Storage />
        </Panel>
      </div>
    </Page>
  );
}
