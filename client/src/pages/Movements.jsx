
import { useState } from 'react';
import {
  History,
  PackagePlus,
  PackageMinus,
  ArrowLeftRight,
  Search,
  Clock3,
  ArrowDownToLine,
  ArrowUpFromLine,
} from 'lucide-react';

import { qty, showTime } from '../api';

import {
  Button,
  Note,
  Page,
  Panel,
  useLoad,
} from '../ui';

const names = {
  OPENING: 'Opening stock',
  STOCK_IN: 'Stock in',
  STOCK_OUT: 'Stock out',
  EXPIRED: 'Expired',
  DAMAGED: 'Damaged',
  DISCARDED: 'Thrown away',
  PURCHASE: 'Purchase',
  PURCHASE_RETURN: 'Purchase cancelled',
  SALE: 'Sale',
  SALE_RETURN: 'Returned by customer',
};

const typeStyles = {
  OPENING: 'bg-blue-50 text-blue-700',
  STOCK_IN: 'bg-green-50 text-green-700',
  STOCK_OUT: 'bg-red-50 text-red-700',
  EXPIRED: 'bg-orange-50 text-orange-700',
  DAMAGED: 'bg-red-50 text-red-700',
  DISCARDED: 'bg-gray-100 text-gray-700',
  PURCHASE: 'bg-green-50 text-green-700',
  PURCHASE_RETURN: 'bg-orange-50 text-orange-700',
  SALE: 'bg-indigo-50 text-indigo-700',
  SALE_RETURN: 'bg-violet-50 text-violet-700',
};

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

function MovementType({ type }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
        typeStyles[type] || 'bg-paper text-soft'
      }`}
    >
      {names[type] || type || 'Unknown'}
    </span>
  );
}

export default function Movements() {
  const [before, setBefore] = useState(null);

  const { data, error } = useLoad(
    `/owner/movements${before ? `?before=${before}` : ''}`
  );

  const movements = data ?? [];

  const stockIn = movements.reduce(
    (sum, m) =>
      sum + Math.max(0, Number(m.change || 0)),
    0
  );

  const stockOut = movements.reduce(
    (sum, m) =>
      sum + Math.max(0, -Number(m.change || 0)),
    0
  );

  const netChange = stockIn - stockOut;

  const stats = [
    {
      label: 'Total movements',
      value: movements.length,
      description: 'Records on this page',
      icon: History,
    },
    {
      label: 'Stock added',
      value: qty(stockIn),
      description: 'Quantity increased',
      icon: PackagePlus,
    },
    {
      label: 'Stock removed',
      value: qty(stockOut),
      description: 'Quantity decreased',
      icon: PackageMinus,
    },
    {
      label: 'Net stock change',
      value: `${netChange > 0 ? '+' : ''}${qty(netChange)}`,
      description: 'Added minus removed',
      icon: ArrowLeftRight,
    },
  ];

  return (
    <Page title="Stock history">
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <SummaryCard
            key={stat.label}
            {...stat}
          />
        ))}
      </div>

      {/* History table */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              Stock movement records
            </h3>

            <p className="mt-1 text-xs text-soft">
              Track every recorded stock increase and decrease.
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            {movements.length} records loaded
          </span>
        </div>

        {!data ? (
          <Note>{error || 'Loading stock history…'}</Note>
        ) : !movements.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-xl bg-paper text-forest">
              <History size={30} />
            </div>

            <p className="font-semibold text-ink">
              No stock movements found
            </p>

            <p className="mt-1 text-sm text-soft">
              Stock entries will appear here when inventory changes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[1050px]">
              <thead>
                <tr>
                  <th>Date and time</th>
                  <th>Product and batch</th>
                  <th>Movement type</th>
                  <th className="num">Change</th>
                  <th className="num">Before</th>
                  <th className="num">After</th>
                  <th>Done by</th>
                  <th>Reason</th>
                </tr>
              </thead>

              <tbody>
                {movements.map((m) => {
                  const change = Number(m.change || 0);

                  return (
                    <tr key={m.id}>
                      {/* Date */}
                      <td>
                        <div className="flex min-w-[145px] items-center gap-2">
                          <Clock3
                            size={15}
                            className="shrink-0 text-soft"
                          />

                          <span className="whitespace-nowrap text-sm">
                            {showTime(m.operation.createdAt)}
                          </span>
                        </div>
                      </td>

                      {/* Product and batch */}
                      <td>
                        <div className="min-w-[155px]">
                          <p className="font-semibold text-ink">
                            {m.product.name}
                          </p>

                          <p className="mt-1 text-xs text-soft">
                            Batch {m.batch.batchNumber}
                          </p>
                        </div>
                      </td>

                      {/* Type */}
                      <td>
                        <MovementType
                          type={m.operation.type}
                        />
                      </td>

                      {/* Quantity change */}
                      <td className="num">
                        <span
                          className={`inline-flex items-center justify-end gap-1 font-semibold ${
                            change < 0
                              ? 'text-red-700'
                              : change > 0
                                ? 'text-green-700'
                                : 'text-soft'
                          }`}
                        >
                          {change > 0 ? (
                            <ArrowDownToLine size={15} />
                          ) : change < 0 ? (
                            <ArrowUpFromLine size={15} />
                          ) : null}

                          {change > 0 ? '+' : ''}
                          {qty(m.change)}
                        </span>
                      </td>

                      {/* Previous stock */}
                      <td className="num">
                        {qty(m.previousStock)}
                      </td>

                      {/* Updated stock */}
                      <td className="num font-semibold text-ink">
                        {qty(m.updatedStock)}
                      </td>

                      {/* User */}
                      <td>
                        {m.operation.user.name}
                      </td>

                      {/* Reason */}
                      <td>
                        <span className="text-sm text-soft">
                          {m.operation.reason || '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data?.length === 50 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 sm:px-5">
            <p className="text-xs text-soft">
              Showing 50 records from this history page.
            </p>

            <div className="flex flex-wrap gap-2">
              {before && (
                <Button
                  kind="plain"
                  onClick={() => setBefore(null)}
                >
                  <History size={16} />
                  Newest entries
                </Button>
              )}

              <Button
                kind="plain"
                onClick={() =>
                  setBefore(data.at(-1).id)
                }
              >
                Older entries
                <ArrowDownToLine size={16} />
              </Button>
            </div>
          </div>
        )}

        {data && data.length > 0 && data.length < 50 && before && (
          <div className="border-t border-line px-4 py-4 sm:px-5">
            <Button
              kind="plain"
              onClick={() => setBefore(null)}
            >
              <History size={16} />
              Back to newest entries
            </Button>
          </div>
        )}
      </Panel>
    </Page>
  );
}
