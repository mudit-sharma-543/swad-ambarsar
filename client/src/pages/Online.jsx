
import { useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  ClipboardPaste,
  Search,
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Package,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';

import {
  api,
  query,
  rupees,
  showTime,
} from '../api';

import {
  Button,
  Field,
  Note,
  Page,
  Panel,
  useLoad,
  useSave,
} from '../ui';

import {
  Choose,
  Pager,
  useDebounced,
} from '../shared';

const fields = {
  orderNumber: [
    'Order number',
    ['order number', 'order no', 'order id', 'order', 'name'],
  ],
  name: [
    'Customer name',
    ['customer name', 'customer', 'shipping name', 'billing name'],
  ],
  phone: [
    'Phone',
    ['phone', 'shipping phone', 'mobile', 'phone number', 'billing phone'],
  ],
  address: [
    'Address',
    ['address', 'shipping address', 'shipping address1', 'shipping street'],
  ],
  state: [
    'State',
    ['state', 'shipping province name', 'shipping state', 'province'],
  ],
  product: [
    'Product',
    ['product', 'product name', 'lineitem name', 'item'],
  ],
  quantity: [
    'Quantity',
    ['quantity', 'qty', 'lineitem quantity'],
  ],
  price: [
    'Price for one',
    ['price', 'rate', 'lineitem price', 'unit price'],
  ],
  payment: [
    'Payment (optional)',
    ['financial status', 'payment status', 'payment'],
  ],
};

function parse(source) {
  const text = source.replace(/^\uFEFF/, '');
  const separator = text.split('\n')[0].includes('\t') ? '\t' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];

    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && !cell) {
      quoted = true;
    } else if (c === separator) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') {
      cell += c;
    }
  }

  row.push(cell.trim());
  rows.push(row);

  return rows.filter((r) => r.some(Boolean));
}

function group(rows, map) {
  const orders = new Map();

  for (const r of rows) {
    const v = (k) =>
      map[k] === '' ? '' : r[map[k]] ?? '';

    const orderNumber = v('orderNumber');

    if (!orders.has(orderNumber)) {
      orders.set(orderNumber, {
        orderNumber,
        name: '',
        phone: '',
        address: '',
        state: '',
        payment: '',
        items: [],
      });
    }

    const o = orders.get(orderNumber);

    for (const k of [
      'name',
      'phone',
      'address',
      'state',
      'payment',
    ]) {
      o[k] ||= v(k);
    }

    if (v('product')) {
      o.items.push({
        name: v('product'),
        quantity: v('quantity').replaceAll(',', ''),
        price: v('price').replace(/[^\d.]/g, ''),
      });
    }
  }

  return [...orders.values()].map((o) => ({
    ...o,
    paid: ['paid', 'prepaid'].includes(
      o.payment.trim().toLowerCase()
    ),
    problem: !o.orderNumber
      ? 'Order number is missing'
      : !o.name
        ? 'Customer name is missing'
        : !o.address
          ? 'Address is missing'
          : !o.state
            ? 'State is missing'
            : !o.items.length ||
                o.items.some(
                  (i) =>
                    !(Number(i.quantity) > 0) ||
                    i.price === ''
                )
              ? 'Check quantity and price'
              : '',
  }));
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

      <p className="mt-3 break-words text-2xl font-bold text-ink">
        {value}
      </p>

      <p className="mt-1 text-xs text-soft">{description}</p>
    </div>
  );
}

export default function Online() {
  const [text, setText] = useState('');
  const [table, setTable] = useState(null);
  const [map, setMap] = useState({});
  const [check, setCheck] = useState(null);
  const [results, setResults] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const list = useLoad(
    query('/owner/online', {
      search: useDebounced(search.trim()),
      page,
    })
  );

  const read = () => {
    const [head, ...rows] = parse(text);

    const names = head.map((h) => h.toLowerCase());

    setMap(
      Object.fromEntries(
        Object.entries(fields).map(([k, [, guesses]]) => {
          const found = guesses
            .map((g) => names.indexOf(g))
            .find((i) => i >= 0);

          return [k, found ?? ''];
        })
      )
    );

    setTable({ head, rows });
    setCheck(null);
    setResults(null);
  };

  const orders = table ? group(table.rows, map) : [];

  const names = [
    ...new Set(
      orders.flatMap((o) => o.items.map((i) => i.name))
    ),
  ];

  const preview = useSave(async () => {
    const { data } = await api.post('/owner/online/check', {
      orderNumbers: orders
        .map((o) => o.orderNumber)
        .filter(Boolean),
      names,
    });

    setCheck(data);
  });

  const reason = (o) =>
    check?.duplicates.includes(o.orderNumber)
      ? 'Already imported'
      : o.problem ||
        (o.items.some((i) => !check?.matches[i.name])
          ? 'Match all products'
          : '');

  const ready = check
    ? orders.filter((o) => !reason(o))
    : [];

  const importing = useSave(async () => {
    const { data } = await api.post(
      '/owner/online/import',
      {
        orders: ready.map(
          ({ payment, problem, ...o }) => ({
            ...o,
            items: o.items.map((i) => ({
              ...i,
              productId: check.matches[i.name],
            })),
          })
        ),
      },
      { timeout: 180000 }
    );

    setResults(data.results);
    setTable(null);
    setCheck(null);
    setText('');
    list.reload();
  });

  const file = async (e) => {
    const f = e.target.files[0];

    if (f) {
      setText(await f.text());
      setResults(null);
    }

    e.target.value = '';
  };

  const importedOrders = list.data?.items ?? [];

  const importedValue = importedOrders.reduce(
    (sum, o) => sum + Number(o.total || 0),
    0
  );

  const successfulImports =
    results?.filter((r) => r.ok).length ?? 0;

  const failedImports =
    results?.filter((r) => !r.ok).length ?? 0;

  const problem = preview.error || importing.error;

  return (
    <Page title="Online orders">
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          label="Total imported orders"
          value={list.data?.total ?? 0}
          description="Orders stored in your system"
          icon={ShoppingBag}
        />

        <SummaryCard
          label="Imported order value"
          value={rupees(importedValue)}
          description="Current page order value"
          icon={IndianRupee}
        />

        <SummaryCard
          label="Orders displayed"
          value={importedOrders.length}
          description="Orders on the current page"
          icon={Package}
        />
      </div>

      {/* Import results */}
      {results && (
        <div className="mb-5 rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
              <CheckCircle2 size={21} />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-ink">
                Import completed
              </h3>

              <p className="mt-1 text-sm text-soft">
                {successfulImports} of {results.length} orders imported successfully.
              </p>
            </div>
          </div>

          {failedImports > 0 && (
            <div className="mt-4 rounded-lg bg-red-50 p-3">
              <p className="mb-2 text-sm font-semibold text-red-800">
                Orders that could not be imported
              </p>

              <ul className="space-y-1 text-sm text-red-800">
                {results
                  .filter((r) => !r.ok)
                  .map((r) => (
                    <li key={r.orderNumber}>
                      {r.orderNumber}: {r.message}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {problem && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
        >
          <AlertCircle size={20} className="mt-0.5 shrink-0" />

          <p className="text-sm">{problem}</p>
        </div>
      )}

      {/* Import section */}
      {!table && (
        <Panel>
          <div className="border-b border-line px-4 py-4 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-paper text-forest">
                <FileSpreadsheet size={20} />
              </div>

              <div>
                <h3 className="font-semibold text-ink">
                  Import online orders
                </h3>

                <p className="mt-1 text-xs text-soft">
                  Paste order data or upload a CSV file.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            <div>
              <Field label="Paste orders with the heading row">
                <textarea
                  className="input min-h-48 resize-y py-3"
                  placeholder="Paste your CSV or tab-separated order data here..."
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setResults(null);
                  }}
                />
              </Field>

              <p className="mt-2 text-xs text-soft">
                Include the column headings in the first row so the
                system can identify the order information.
              </p>
            </div>

            <div className="rounded-xl border border-dashed border-line bg-paper/50 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-forest">
                  <Upload size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    Upload order file
                  </p>

                  <p className="mt-1 text-xs text-soft">
                    Supported formats: CSV, TSV and TXT.
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper">
                  <FileSpreadsheet size={16} />
                  Choose file

                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    className="hidden"
                    onChange={file}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-soft">
                {text.trim()
                  ? 'Order data is ready to read.'
                  : 'Paste data or choose a file to continue.'}
              </p>

              <Button
                disabled={!text.trim()}
                onClick={read}
              >
                <ClipboardPaste size={17} />
                Read orders
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* Column mapping */}
      {table && !check && (
        <Panel>
          <div className="border-b border-line px-4 py-4 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-paper text-forest">
                <FileSpreadsheet size={20} />
              </div>

              <div>
                <h3 className="font-semibold text-ink">
                  Map your columns
                </h3>

                <p className="mt-1 text-xs text-soft">
                  Match the imported file headings with the required order fields.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="mb-4 rounded-lg bg-paper p-3 text-sm text-soft">
              {table.rows.length} data rows detected and {table.head.length} columns found.
              Check the mapping before continuing.
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(fields).map(([k, [label]]) => (
                <Choose
                  key={k}
                  label={label}
                  value={map[k]}
                  options={[
                    ['', 'Not in this data'],
                    ...table.head.map((h, i) => [
                      i,
                      h || `Column ${i + 1}`,
                    ]),
                  ]}
                  onChange={(e) =>
                    setMap({
                      ...map,
                      [k]:
                        e.target.value === ''
                          ? ''
                          : Number(e.target.value),
                    })
                  }
                />
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              <Button
                disabled={preview.busy || !names.length}
                onClick={() => preview.save()}
              >
                {preview.busy ? 'Checking…' : 'See preview'}
              </Button>

              <Button
                kind="plain"
                onClick={() => {
                  setTable(null);
                  setCheck(null);
                }}
              >
                <ArrowLeft size={16} />
                Back
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* Product matching and order preview */}
      {check && (
        <div className="space-y-5">
          <Panel>
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h3 className="font-semibold text-ink">
                Match imported products
              </h3>

              <p className="mt-1 text-xs text-soft">
                Select the corresponding inventory product for each imported product name.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="table min-w-[500px]">
                <thead>
                  <tr>
                    <th>Imported product</th>
                    <th>Inventory product</th>
                  </tr>
                </thead>

                <tbody>
                  {names.map((n) => (
                    <tr
                      key={n}
                      className={
                        check.matches[n]
                          ? ''
                          : 'bg-amber-50'
                      }
                    >
                      <td className="font-medium">{n}</td>

                      <td>
                        <select
                          className="input min-w-[220px]"
                          aria-label={`Product for ${n}`}
                          value={check.matches[n] ?? ''}
                          onChange={(e) =>
                            setCheck({
                              ...check,
                              matches: {
                                ...check.matches,
                                [n]:
                                  Number(e.target.value) || null,
                              },
                            })
                          }
                        >
                          <option value="">
                            Choose product…
                          </option>

                          {check.products.map((p) => (
                            <option
                              key={p.id}
                              value={p.id}
                            >
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h3 className="font-semibold text-ink">
                Order import preview
              </h3>

              <p className="mt-1 text-xs text-soft">
                Review order details before importing.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="table min-w-[850px]">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>State</th>
                    <th className="num">Amount</th>
                    <th>Payment</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {orders.map((o, index) => {
                    const issue = reason(o);

                    const amount = o.items.reduce(
                      (sum, i) =>
                        sum +
                        Number(i.quantity) * Number(i.price),
                      0
                    );

                    return (
                      <tr key={`${o.orderNumber}-${index}`}>
                        <td className="font-semibold">
                          {o.orderNumber || 'Missing'}
                        </td>

                        <td>{o.name || '—'}</td>

                        <td>{o.state || '—'}</td>

                        <td className="num font-medium">
                          {rupees(amount)}
                        </td>

                        <td>
                          {o.paid ? 'Paid' : 'Not paid'}
                        </td>

                        <td>
                          <span
                            className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${
                              issue
                                ? 'bg-red-50 text-red-700'
                                : 'bg-green-50 text-green-700'
                            }`}
                          >
                            {issue || 'Ready'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 sm:px-5">
              <div>
                <p className="font-semibold text-ink">
                  {ready.length} of {orders.length} orders ready
                </p>

                <p className="mt-1 text-xs text-soft">
                  Orders with issues or duplicates will not be imported.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  kind="plain"
                  onClick={() => setCheck(null)}
                >
                  <ArrowLeft size={16} />
                  Back
                </Button>

                <Button
                  disabled={
                    importing.busy || !ready.length
                  }
                  onClick={() => importing.save()}
                >
                  {importing.busy ? (
                    <>
                      <RefreshCw size={16} />
                      Importing…
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      Import {ready.length} orders
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* Imported order search */}
      <div className="mb-5 mt-6 rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3">
          <h3 className="font-semibold text-ink">
            Imported order history
          </h3>

          <p className="mt-1 text-sm text-soft">
            Find orders that have already been imported.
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
            aria-label="Search orders"
            placeholder="Search imported orders..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Imported orders table */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              Imported orders
            </h3>

            <p className="mt-1 text-xs text-soft">
              {list.data?.total ?? 0} orders found
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            Page {page}
          </span>
        </div>

        {!list.data ? (
          <Note>{list.error || 'Loading orders…'}</Note>
        ) : !importedOrders.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <ShoppingBag
              size={34}
              className="mb-3 text-soft"
            />

            <p className="font-semibold text-ink">
              No online orders yet
            </p>

            <p className="mt-1 text-sm text-soft">
              Import your first order file to see orders here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[650px]">
              <thead>
                <tr>
                  <th>Order number</th>
                  <th>Customer</th>
                  <th className="num">Total amount</th>
                  <th>Imported at</th>
                </tr>
              </thead>

              <tbody>
                {importedOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold text-forest">
                      {o.orderNumber}
                    </td>

                    <td>{o.customerName}</td>

                    <td className="num font-semibold">
                      {rupees(o.total)}
                    </td>

                    <td>
                      <span className="text-sm text-soft">
                        {showTime(o.createdAt)}
                      </span>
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
            total={list.data?.total ?? 0}
            onPage={setPage}
          />
        </div>
      </Panel>
    </Page>
  );
}
