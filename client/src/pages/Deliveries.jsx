
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Plus,
  Search,
  Truck,
  Package,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  CalendarDays,
  MapPin,
  Pencil,
} from 'lucide-react';

import {
  api,
  clean,
  errorText,
  query,
  showDate,
} from '../api';

import {
  Button,
  FormEnd,
  Modal,
  Note,
  Page,
  Panel,
  useLoad,
  useSave,
  useToast,
} from '../ui';

import {
  Choose,
  Pager,
  Text,
  useDebounced,
} from '../shared';

const statuses = [
  ['PENDING', 'Pending'],
  ['READY', 'Ready for dispatch'],
  ['DISPATCHED', 'Dispatched'],
  ['IN_TRANSIT', 'In transit'],
  ['DELIVERED', 'Delivered'],
  ['DELAYED', 'Delayed'],
  ['RETURNED', 'Returned'],
  ['CANCELLED', 'Cancelled'],
];

const statusStyles = {
  PENDING: 'bg-amber-50 text-amber-700',
  READY: 'bg-blue-50 text-blue-700',
  DISPATCHED: 'bg-indigo-50 text-indigo-700',
  IN_TRANSIT: 'bg-violet-50 text-violet-700',
  DELIVERED: 'bg-green-50 text-green-700',
  DELAYED: 'bg-red-50 text-red-700',
  RETURNED: 'bg-orange-50 text-orange-700',
  CANCELLED: 'bg-paper text-soft',
};

function StatusBadge({ status }) {
  const label =
    statuses.find(([key]) => key === status)?.[1] || status;

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
        statusStyles[status] || 'bg-paper text-soft'
      }`}
    >
      {label}
    </span>
  );
}

function SummaryCard({ label, value, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-soft">{label}</p>

        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-ink">
        {value}
      </p>

      <p className="mt-1 text-xs text-soft">
        {description}
      </p>
    </div>
  );
}

function DeliveryForm({ item, settings, onDone, onClose }) {
  const prefix = settings.trackingPrefix;

  const { register, handleSubmit } = useForm({
    defaultValues: {
      customerName: item.customerName,
      phone: item.phone ?? '',
      address: item.address,
      orderRef: item.orderRef ?? '',
      courier: item.courier ?? settings.courier,
      trackingNumber: item.trackingNumber ?? '',
      dispatchDate: item.dispatchDate?.slice(0, 10) ?? '',
      expectedDate: item.expectedDate?.slice(0, 10) ?? '',
      status: item.status ?? 'PENDING',
      remarks: item.remarks ?? '',
    },
  });

  const { save, busy, error } = useSave(async (v) => {
    const n = v.trackingNumber.trim();

    const addPrefix =
      n &&
      prefix &&
      v.courier === settings.courier &&
      !n.startsWith(prefix);

    const values = clean({
      ...v,
      trackingNumber: addPrefix ? prefix + n : n,
    });

    if (item.id) {
      await api.patch(
        `/owner/deliveries/${item.id}`,
        values
      );
    } else {
      await api.post('/owner/deliveries', values);
    }

    onDone();
  });

  return (
    <Modal
      title={item.id ? 'Edit delivery' : 'Add delivery'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(save)}>
        <div className="mb-5 rounded-xl border border-line bg-paper p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-white text-forest">
              <Truck size={20} />
            </div>

            <div>
              <p className="font-semibold text-ink">
                Delivery information
              </p>

              <p className="mt-1 text-xs text-soft">
                Customer and shipping details.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Customer name"
            required
            {...register('customerName')}
          />

          <Text
            label="Phone"
            {...register('phone')}
          />

          <div className="sm:col-span-2">
            <Text
              label="Address"
              required
              {...register('address')}
            />
          </div>

          <Text
            label="Order or bill number"
            {...register('orderRef')}
          />

          <Text
            label="Courier"
            required
            {...register('courier')}
          />

          <Text
            label="Tracking number"
            hint={
              prefix
                ? `${prefix} is added at the start for ${settings.courier}.`
                : undefined
            }
            {...register('trackingNumber')}
          />

          <Choose
            label="Status"
            options={statuses}
            {...register('status')}
          />

          <Text
            label="Dispatch date"
            type="date"
            {...register('dispatchDate')}
          />

          <Text
            label="Expected delivery"
            type="date"
            {...register('expectedDate')}
          />

          <div className="sm:col-span-2">
            <Text
              label="Remarks"
              {...register('remarks')}
            />
          </div>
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

  const { data, error, reload } = useLoad(
    query('/owner/deliveries', {
      search: useDebounced(text.trim()),
      status,
      dispatchDate,
      page,
    })
  );

  const counts = data?.counts ?? {};

  const all = Object.values(counts).reduce(
    (a, b) => a + b,
    0
  );

  const move = async (d, next) => {
    try {
      await api.patch(
        `/owner/deliveries/${d.id}`,
        { status: next }
      );

      toast('Status updated.');
      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const filters = [
    ['', 'All'],
    ...statuses,
  ];

  const summary = [
    {
      label: 'Total deliveries',
      value: all,
      description: 'All delivery records',
      icon: Package,
    },
    {
      label: 'Pending',
      value: counts.PENDING ?? 0,
      description: 'Awaiting processing',
      icon: Clock3,
    },
    {
      label: 'In transit',
      value: counts.IN_TRANSIT ?? 0,
      description: 'Currently on the way',
      icon: Truck,
    },
    {
      label: 'Delivered',
      value: counts.DELIVERED ?? 0,
      description: 'Successfully delivered',
      icon: CheckCircle2,
    },
    {
      label: 'Delayed',
      value: counts.DELAYED ?? 0,
      description: 'Require attention',
      icon: AlertTriangle,
    },
  ];

  return (
    <Page
      title="Deliveries"
      action={
        <Button
          disabled={!settings}
          onClick={() => setOpen({})}
        >
          <Plus size={18} />
          Add delivery
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summary.map((stat) => (
          <SummaryCard
            key={stat.label}
            {...stat}
          />
        ))}
      </div>

      {/* Status filters */}
      <div className="mb-5 rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3">
          <h3 className="font-semibold text-ink">
            Delivery status
          </h3>

          <p className="mt-1 text-sm text-soft">
            Filter deliveries by their current status.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map(([key, label]) => {
            const active = status === key;

            return (
              <Button
                key={key}
                kind={active ? 'main' : 'plain'}
                aria-pressed={active}
                onClick={() => {
                  setStatus(key);
                  setPage(1);
                }}
              >
                {label}
                <span className={active ? 'opacity-80' : 'text-soft'}>
                  ({key ? counts[key] ?? 0 : all})
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {/* Search and date filters */}
      <div className="mb-5 rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3">
          <h3 className="font-semibold text-ink">
            Find deliveries
          </h3>

          <p className="mt-1 text-sm text-soft">
            Search by customer, order or tracking number.
          </p>
        </div>

        <div className="grid items-end gap-4 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft"
            />

            <input
              className="input pl-10"
              type="search"
              aria-label="Search deliveries"
              placeholder="Tracking number, customer or order..."
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Text
            label="Dispatch date"
            type="date"
            value={dispatchDate}
            onChange={(e) => {
              setDispatchDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Delivery list */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              Delivery records
            </h3>

            <p className="mt-1 text-xs text-soft">
              {data?.total ?? 0} deliveries found
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            Page {page}
          </span>
        </div>

        {!data ? (
          <Note>{error || 'Loading deliveries…'}</Note>
        ) : !data.items.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <Truck
              size={36}
              className="mb-3 text-soft"
            />

            <p className="font-semibold text-ink">
              No deliveries found
            </p>

            <p className="mt-1 text-sm text-soft">
              Try changing your filters or add a new delivery.
            </p>

            <Button
              className="mt-4"
              disabled={!settings}
              onClick={() => setOpen({})}
            >
              <Plus size={17} />
              Add delivery
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[1000px]">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Order</th>
                  <th>Tracking details</th>
                  <th>Dispatch date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>

              <tbody>
                {data.items.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="min-w-[160px]">
                        <p className="font-semibold text-ink">
                          {d.customerName}
                        </p>

                        <p className="mt-1 text-xs text-soft">
                          {d.phone || 'No phone number'}
                        </p>
                      </div>
                    </td>

                    <td>
                      {d.orderRef || (
                        <span className="text-soft">—</span>
                      )}
                    </td>

                    <td>
                      <div className="min-w-[170px]">
                        <p className="font-medium text-ink">
                          {d.courier || 'No courier'}
                        </p>

                        <p className="mt-1 text-xs text-soft">
                          {d.trackingNumber || 'No tracking number'}
                        </p>
                      </div>
                    </td>

                    <td>
                      {d.dispatchDate ? (
                        <div>
                          <p className="font-medium text-ink">
                            {showDate(d.dispatchDate)}
                          </p>

                          <p className="mt-1 text-xs text-soft">
                            {d.days} days ago
                          </p>
                        </div>
                      ) : (
                        <span className="text-soft">
                          Not yet dispatched
                        </span>
                      )}
                    </td>

                    <td>
                      <select
                        aria-label={`Status for ${d.customerName}`}
                        className="input min-w-[165px]"
                        value={d.status}
                        onChange={(e) =>
                          move(d, e.target.value)
                        }
                      >
                        {statuses.map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>

                      <div className="mt-2">
                        <StatusBadge status={d.status} />
                      </div>
                    </td>

                    <td className="text-right">
                      <Button
                        kind="plain"
                        disabled={!settings}
                        onClick={() => setOpen(d)}
                      >
                        <Pencil size={15} />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-line px-4 py-2 sm:px-5">
          <Pager
            page={page}
            total={data?.total ?? 0}
            onPage={setPage}
          />
        </div>
      </Panel>

      {/* Add / Edit delivery */}
      {open && settings && (
        <DeliveryForm
          item={open}
          settings={settings}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            toast('Delivery saved.');
            reload();
          }}
        />
      )}
    </Page>
  );
}
