
import { useState } from 'react';
import {
  Plus,
  Search,
  ShoppingCart,
  IndianRupee,
  Wallet,
  Clock3,
  Package,
  Trash2,
  CalendarDays,
  FileText,
} from 'lucide-react';

import {
  api,
  clean,
  errorText,
  qty,
  query,
  rupees,
  showDate,
  showTime,
  today,
} from '../api';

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

import {
  Choose,
  methods,
  Pager,
  PartyPicker,
  ProductPicker,
  Text,
  useDebounced,
} from '../shared';

function NewPurchase({ onDone, onBack }) {
  const waiting = useLoad('/owner/batches/waiting').data ?? [];

  const [supplier, setSupplier] = useState(null);

  const [head, setHead] = useState({
    invoiceNumber: '',
    date: today(),
    paid: '',
    method: 'CASH',
    remarks: '',
  });

  const [items, setItems] = useState([]);

  const set = (key) => (e) =>
    setHead({ ...head, [key]: e.target.value });

  const change = (rowId, values) =>
    setItems(
      items.map((i) =>
        i.rowId === rowId ? { ...i, ...values } : i
      )
    );

  const add = (p) =>
    setItems((old) => [
      ...old,
      {
        rowId: crypto.randomUUID(),
        product: p,
        quantity: '',
        price: p.purchasePrice,
        gstRate: p.gstRate,
        expiryDate: '',
        mfgDate: '',
        batchNumber: '',
        waitingBatchId: '',
      },
    ]);

  const remove = (rowId) =>
    setItems((old) => old.filter((i) => i.rowId !== rowId));

  const total = items.reduce(
    (sum, i) =>
      sum +
      Number(i.quantity) *
        Number(i.price) *
        (1 + Number(i.gstRate) / 100),
    0
  );

  const paid = Number(head.paid || 0);
  const balance = total - paid;

  const { save, busy, error } = useSave(async () => {
    await api.post('/owner/purchases', {
      ...clean(head),
      supplierId: supplier.id,
      items: items.map(({ rowId, product, ...i }) => ({
        ...clean(i),
        productId: product.id,
      })),
    });

    onDone();
  });

  return (
    <Page
      title="New purchase"
      action={
        <Button kind="plain" onClick={onBack}>
          Back to purchases
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();

          if (supplier && items.length) save();
        }}
      >
        {/* Supplier and purchase information */}
        <Panel>
          <div className="border-b border-line px-4 py-4 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-paper text-forest">
                <FileText size={20} />
              </div>

              <div>
                <h3 className="font-semibold text-ink">
                  Purchase information
                </h3>
                <p className="mt-1 text-xs text-soft">
                  Enter supplier and invoice details.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 p-4 md:grid-cols-3 sm:p-5">
            <PartyPicker
              type="SUPPLIER"
              value={supplier}
              onPick={setSupplier}
            />

            <Text
              label="Supplier bill number"
              required
              maxLength={60}
              value={head.invoiceNumber}
              onChange={set('invoiceNumber')}
            />

            <Text
              label="Purchase date"
              type="date"
              required
              value={head.date}
              onChange={set('date')}
            />
          </div>
        </Panel>

        {/* Product selection */}
        <div className="mt-5">
          <Panel>
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-paper text-forest">
                  <Package size={20} />
                </div>

                <div>
                  <h3 className="font-semibold text-ink">
                    Purchase items
                  </h3>
                  <p className="mt-1 text-xs text-soft">
                    Add products and enter their batch details.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <ProductPicker onPick={add} />

              {!items.length ? (
                <div className="mt-4 rounded-lg border border-dashed border-line py-10 text-center">
                  <ShoppingCart
                    size={30}
                    className="mx-auto mb-3 text-soft"
                  />
                  <p className="font-semibold text-ink">
                    No products added
                  </p>
                  <p className="mt-1 text-sm text-soft">
                    Search and select a product to add it to this purchase.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {items.map((i, index) => {
                    const scanned = waiting.filter(
                      (b) => b.productId === i.product.id
                    );

                    const on = (key) => ({
                      value: i[key],
                      onChange: (e) =>
                        change(i.rowId, {
                          [key]: e.target.value,
                        }),
                    });

                    const lineTotal =
                      Number(i.quantity) *
                      Number(i.price) *
                      (1 + Number(i.gstRate) / 100);

                    return (
                      <div
                        key={i.rowId}
                        className="rounded-xl border border-line bg-white p-4"
                      >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 items-center justify-center rounded-lg bg-paper text-sm font-semibold text-forest">
                              {index + 1}
                            </span>

                            <div>
                              <p className="font-semibold text-ink">
                                {i.product.name}
                              </p>
                              <p className="mt-1 text-xs text-soft">
                                {i.product.unit.name}
                              </p>
                            </div>
                          </div>

                          <Button
                            kind="danger"
                            onClick={() => remove(i.rowId)}
                          >
                            <Trash2 size={15} />
                            Remove
                          </Button>
                        </div>

                        {scanned.length > 0 && (
                          <div className="mb-4 rounded-lg bg-paper p-3">
                            <Choose
                              label="Did staff already scan this stock in?"
                              value={i.waitingBatchId}
                              options={[
                                ['', 'No, add new stock'],
                                ...scanned.map((b) => [
                                  b.id,
                                  `Yes: ${qty(b.qtyReceived)} ${b.product.unit.name}, ${showTime(b.receivedAt)}`,
                                ]),
                              ]}
                              onChange={(e) => {
                                const b = scanned.find(
                                  (x) =>
                                    String(x.id) === e.target.value
                                );

                                change(i.rowId, {
                                  waitingBatchId: e.target.value,
                                  quantity: b ? b.qtyReceived : '',
                                });
                              }}
                            />
                          </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          <Text
                            label={`Quantity (${i.product.unit.name})`}
                            type="number"
                            min="0"
                            step={
                              i.product.unit.allowsDecimal
                                ? '0.001'
                                : '1'
                            }
                            required
                            readOnly={Boolean(i.waitingBatchId)}
                            {...on('quantity')}
                          />

                          <Text
                            label="Price before GST (₹)"
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            {...on('price')}
                          />

                          <Text
                            label="GST (%)"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            required
                            {...on('gstRate')}
                          />

                          <Text
                            label="Expiry date"
                            type="date"
                            required={i.product.tracksExpiry}
                            {...on('expiryDate')}
                          />

                          <Text
                            label="Made on (optional)"
                            type="date"
                            {...on('mfgDate')}
                          />

                          <Text
                            label="Batch number (optional)"
                            maxLength={60}
                            {...on('batchNumber')}
                          />
                        </div>

                        <div className="mt-4 flex justify-end border-t border-line pt-3">
                          <div className="text-right">
                            <p className="text-xs text-soft">
                              Item total including GST
                            </p>
                            <p className="mt-1 font-bold text-ink">
                              {rupees(lineTotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>
        </div>

        {/* Payment information */}
        <div className="mt-5">
          <Panel>
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h3 className="font-semibold text-ink">
                Payment information
              </h3>
              <p className="mt-1 text-xs text-soft">
                Record how much was paid to the supplier.
              </p>
            </div>

            <div className="grid gap-4 p-4 md:grid-cols-3 sm:p-5">
              <Text
                label="Paid now (₹)"
                type="number"
                min="0"
                step="0.01"
                value={head.paid}
                onChange={set('paid')}
              />

              <Choose
                label="Paid by"
                options={methods}
                value={head.method}
                onChange={set('method')}
              />

              <Text
                label="Remarks"
                maxLength={500}
                value={head.remarks}
                onChange={set('remarks')}
              />
            </div>
          </Panel>
        </div>

        {/* Purchase summary */}
        <div className="mt-5 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-soft">
                Purchase total
              </p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {rupees(total)}
              </p>
              <p className="mt-1 text-xs text-soft">
                {items.length} product line(s)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6 text-right">
              <div>
                <p className="text-xs text-soft">Paid now</p>
                <p className="mt-1 font-semibold text-ink">
                  {rupees(paid)}
                </p>
              </div>

              <div>
                <p className="text-xs text-soft">Balance</p>
                <p className="mt-1 font-semibold text-ink">
                  {rupees(balance)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {(!supplier || !items.length) && (
          <p className="mt-3 text-sm text-soft">
            Choose a supplier and add at least one product.
          </p>
        )}

        <FormEnd
          busy={busy || !supplier || !items.length}
          error={error}
          label="Save purchase"
        />
      </form>
    </Page>
  );
}

export default function Purchases() {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);

  const toast = useToast();

  const { data, error, reload } = useLoad(
    query('/owner/purchases', {
      search: useDebounced(text.trim()),
      page,
    })
  );

  const purchases = data?.items ?? [];

  const totalValue = purchases.reduce(
    (sum, p) => sum + Number(p.total || 0),
    0
  );

  const totalPaid = purchases.reduce(
    (sum, p) => sum + Number(p.paid || 0),
    0
  );

  const outstanding = purchases.reduce(
    (sum, p) =>
      sum +
      (p.cancelled
        ? 0
        : Math.max(0, Number(p.total || 0) - Number(p.paid || 0))),
    0
  );

  const cancel = async (p) => {
    if (
      !window.confirm(
        `Cancel purchase ${p.invoiceNumber}? Its stock will be removed.`
      )
    ) {
      return;
    }

    try {
      await api.post(`/owner/purchases/${p.id}/cancel`);

      toast('Purchase cancelled.');
      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  if (adding) {
    return (
      <NewPurchase
        onBack={() => setAdding(false)}
        onDone={() => {
          setAdding(false);
          toast('Purchase saved and stock added.');
          reload();
        }}
      />
    );
  }

  const stats = [
    {
      label: 'Total purchases',
      value: data?.total ?? 0,
      description: 'Purchases matching search',
      icon: ShoppingCart,
    },
    {
      label: 'Purchase value',
      value: rupees(totalValue),
      description: 'Current page total',
      icon: IndianRupee,
    },
    {
      label: 'Amount paid',
      value: rupees(totalPaid),
      description: 'Current page payments',
      icon: Wallet,
    },
    {
      label: 'Outstanding',
      value: rupees(outstanding),
      description: 'Current page balance',
      icon: Clock3,
    },
  ];

  return (
    <Page
      title="Purchases"
      action={
        <Button onClick={() => setAdding(true)}>
          <Plus size={18} />
          New purchase
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-line bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-soft">
                  {stat.label}
                </p>

                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
                  <Icon size={20} />
                </div>
              </div>

              <p className="mt-3 break-words text-2xl font-bold text-ink">
                {stat.value}
              </p>

              <p className="mt-1 text-xs text-soft">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Search */}
      <div className="mb-5 rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3">
          <h3 className="font-semibold text-ink">
            Purchase history
          </h3>

          <p className="mt-1 text-sm text-soft">
            Search and manage supplier purchases.
          </p>
        </div>

        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft"
          />

          <input
            className="input pl-10"
            type="search"
            aria-label="Search purchases"
            placeholder="Search by supplier or bill number..."
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Purchase table */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              All purchases
            </h3>

            <p className="mt-1 text-xs text-soft">
              {data?.total ?? 0} purchase records found
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            Page {page}
          </span>
        </div>

        {!data ? (
          <Note>{error || 'Loading purchases…'}</Note>
        ) : !purchases.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <ShoppingCart
              size={34}
              className="mb-3 text-soft"
            />

            <p className="font-semibold text-ink">
              No purchases found
            </p>

            <p className="mt-1 text-sm text-soft">
              Try another search or create a new purchase.
            </p>

            <Button
              className="mt-4"
              onClick={() => setAdding(true)}
            >
              <Plus size={17} />
              New purchase
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[1050px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Bill number</th>
                  <th>Items</th>
                  <th className="num">Total</th>
                  <th className="num">Paid</th>
                  <th className="num">Balance</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>

              <tbody>
                {purchases.map((p) => {
                  const balance = Math.max(
                    0,
                    Number(p.total || 0) - Number(p.paid || 0)
                  );

                  return (
                    <tr
                      key={p.id}
                      className={p.cancelled ? 'text-soft' : ''}
                    >
                      <td>
                        <div className="flex items-center gap-2">
                          <CalendarDays
                            size={15}
                            className="shrink-0 text-soft"
                          />

                          <span>{showDate(p.date)}</span>
                        </div>
                      </td>

                      <td>
                        <span className="font-semibold text-ink">
                          {p.supplier.name}
                        </span>
                      </td>

                      <td>
                        <span className="font-medium">
                          {p.invoiceNumber}
                        </span>
                      </td>

                      <td>
                        <div className="max-w-[250px] text-sm">
                          {p.items.map((i) => (
                            <div key={`${p.id}-${i.name}`}>
                              {i.name} × {qty(i.quantity)}
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="num font-semibold">
                        {rupees(p.total)}
                      </td>

                      <td className="num">
                        {rupees(p.paid)}
                      </td>

                      <td className="num">
                        {p.cancelled ? (
                          '—'
                        ) : (
                          <span
                            className={
                              balance > 0
                                ? 'font-semibold text-red-700'
                                : 'font-medium text-forest'
                            }
                          >
                            {rupees(balance)}
                          </span>
                        )}
                      </td>

                      <td className="text-right">
                        {p.cancelled ? (
                          <span className="rounded-md bg-paper px-3 py-1.5 text-xs font-semibold text-soft">
                            Cancelled
                          </span>
                        ) : (
                          <Button
                            kind="plain"
                            onClick={() => cancel(p)}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
    </Page>
  );
}
