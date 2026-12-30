
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Plus,
  Printer,
  Search,
  Users,
  TrendingUp,
  TrendingDown,
  UserRound,
  Building2,
  FileText,
  Pencil,
} from 'lucide-react';

import {
  api,
  clean,
  downloadCsv,
  query,
  rupees,
  showDate,
  today,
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
  methods,
  Pager,
  Print,
  Text,
  useDebounced,
} from '../shared';

const kinds = {
  OPENING: 'Opening balance',
  SALE: 'Sale',
  PAYMENT: 'Payment',
  CREDIT_NOTE: 'Goods returned',
  REFUND: 'Refund',
  PURCHASE: 'Purchase',
  PURCHASE_CANCEL: 'Purchase cancelled',
  ADJUSTMENT: 'Adjustment',
};

function balanceText(type, value) {
  const n = type === 'CUSTOMER' ? Number(value) : -Number(value);

  if (n === 0) return 'Nothing due';

  if (type === 'CUSTOMER') {
    return n > 0
      ? `${rupees(n)} to receive`
      : `${rupees(-n)} advance`;
  }

  return n > 0
    ? `${rupees(n)} to pay`
    : `${rupees(-n)} paid extra`;
}

function PartyForm({ type, party, states, onDone, onClose }) {
  const isNew = !party.id;

  const { register, handleSubmit } = useForm({
    defaultValues: {
      name: party.name,
      phone: party.phone ?? '',
      address: party.address ?? '',
      gstin: party.gstin ?? '',
      stateCode: party.stateCode ?? '03',
    },
  });

  const { save, busy, error } = useSave(async (v) => {
    if (isNew) {
      await api.post('/owner/parties', {
        ...clean(v),
        type,
      });
    } else {
      await api.patch(
        `/owner/parties/${party.id}`,
        clean(v)
      );
    }

    onDone('Details saved.');
  });

  return (
    <Modal
      title={`${isNew ? 'Add' : 'Edit'} ${type.toLowerCase()}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text
            label="Name"
            required
            maxLength={150}
            {...register('name')}
          />

          <Text
            label="Phone"
            inputMode="tel"
            maxLength={15}
            {...register('phone')}
          />

          <div className="sm:col-span-2">
            <Text
              label="Address"
              maxLength={500}
              {...register('address')}
            />
          </div>

          <Text
            label="GSTIN (optional)"
            maxLength={15}
            {...register('gstin')}
          />

          <Choose
            label="State"
            options={Object.entries(states).sort(
              (a, b) => a[1].localeCompare(b[1])
            )}
            {...register('stateCode')}
          />

          {isNew && (
            <div className="sm:col-span-2">
              <Text
                label="Opening balance (₹)"
                hint={
                  type === 'CUSTOMER'
                    ? 'Amount they owe you'
                    : 'Amount you owe them'
                }
                type="number"
                min="0"
                step="0.01"
                {...register('opening')}
              />
            </div>
          )}
        </div>

        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

function EntryForm({ party, onDone, onClose }) {
  const requestId = useRef(crypto.randomUUID());

  const customer = party.type === 'CUSTOMER';

  const {
    register,
    handleSubmit,
    watch,
  } = useForm({
    defaultValues: {
      kind: 'PAYMENT',
      date: today(),
      method: 'CASH',
      side: customer ? 'debit' : 'credit',
    },
  });

  const kind = watch('kind');

  const { save, busy, error } = useSave(async (v) => {
    await api.post(
      `/owner/parties/${party.id}/entries`,
      {
        ...clean(v),
        requestId: requestId.current,
      }
    );

    onDone('Entry saved.');
  });

  return (
    <Modal
      title={`New entry: ${party.name}`}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit(save)}
        className="space-y-4"
      >
        <Choose
          label="Type"
          options={[
            [
              'PAYMENT',
              customer ? 'Payment received' : 'Payment made',
            ],
            ['ADJUSTMENT', 'Correction'],
          ]}
          {...register('kind')}
        />

        <Text
          label="Amount (₹)"
          type="number"
          min="0.01"
          step="0.01"
          required
          {...register('amount')}
        />

        <Text
          label="Date"
          type="date"
          required
          {...register('date')}
        />

        {kind === 'PAYMENT' ? (
          <Choose
            key="method"
            label="Paid by"
            options={methods}
            {...register('method')}
          />
        ) : (
          <Choose
            key="side"
            label="Effect"
            options={
              customer
                ? [
                    ['debit', 'Customer owes more'],
                    ['credit', 'Customer owes less'],
                  ]
                : [
                    ['credit', 'We owe more'],
                    ['debit', 'We owe less'],
                  ]
            }
            {...register('side')}
          />
        )}

        <Text
          label={kind === 'PAYMENT' ? 'Note (optional)' : 'Reason'}
          required={kind !== 'PAYMENT'}
          maxLength={300}
          {...register('note')}
        />

        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

function Statement({ party, onClose, onChange }) {
  const [from, setFrom] = useState(
    `${today().slice(0, 7)}-01`
  );

  const [to, setTo] = useState(today());
  const [adding, setAdding] = useState(false);

  const toast = useToast();

  const { data, error, reload } = useLoad(
    query(`/owner/parties/${party.id}/statement`, {
      from,
      to,
    })
  );

  const table = data && (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-paper p-3">
          <p className="text-xs text-soft">Opening balance</p>
          <p className="mt-1 font-semibold text-ink">
            {balanceText(party.type, data.opening)}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-paper p-3">
          <p className="text-xs text-soft">Closing balance</p>
          <p className="mt-1 font-semibold text-ink">
            {balanceText(party.type, data.closing)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="table min-w-[650px]">
          <thead>
            <tr>
              <th>Date</th>
              <th>Details</th>
              <th className="num">Debit</th>
              <th className="num">Credit</th>
            </tr>
          </thead>

          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id}>
                <td>{showDate(r.date)}</td>

                <td>
                  <div className="min-w-[180px]">
                    <p className="font-medium">
                      {kinds[r.kind] || r.kind}
                    </p>

                    {(r.reference || r.note) && (
                      <p className="mt-1 text-xs text-soft">
                        {[r.reference, r.note]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </td>

                <td className="num">
                  {Number(r.debit)
                    ? rupees(r.debit)
                    : ''}
                </td>

                <td className="num">
                  {Number(r.credit)
                    ? rupees(r.credit)
                    : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!data.rows.length && (
          <Note>No transactions found for this period.</Note>
        )}
      </div>
    </>
  );

  const download = () =>
    downloadCsv(`statement-${party.id}.csv`, [
      [
        'Date',
        'Type',
        'Reference',
        'Note',
        'Debit',
        'Credit',
        'Balance',
      ],
      ...data.rows.map((r) => [
        r.date.slice(0, 10),
        kinds[r.kind],
        r.reference,
        r.note,
        r.debit,
        r.credit,
        r.balance,
      ]),
    ]);

  return (
    <Modal
      title={`${party.name} — Account`}
      onClose={onClose}
    >
      <div className="mb-4 rounded-xl border border-line bg-paper p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-white text-forest">
            {party.type === 'CUSTOMER' ? (
              <UserRound size={20} />
            ) : (
              <Building2 size={20} />
            )}
          </div>

          <div>
            <p className="font-semibold text-ink">
              {party.name}
            </p>

            <p className="mt-1 text-xs text-soft">
              {party.phone || 'No phone number'}
            </p>
          </div>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <Text
          label="From"
          type="date"
          value={from}
          onChange={(e) =>
            e.target.value && setFrom(e.target.value)
          }
        />

        <Text
          label="To"
          type="date"
          value={to}
          onChange={(e) =>
            e.target.value && setTo(e.target.value)
          }
        />
      </div>

      {!data ? (
        <Note>{error || 'Loading statement…'}</Note>
      ) : (
        table
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => setAdding(true)}>
          <Plus size={16} />
          Add payment
        </Button>

        <Button
          kind="plain"
          disabled={!data}
          onClick={() => window.print()}
        >
          <Printer size={17} />
          Print or PDF
        </Button>

        <Button
          kind="plain"
          disabled={!data}
          onClick={download}
        >
          Export CSV
        </Button>
      </div>

      {/* Dedicated print layout for both customers and suppliers */}
      {data && (
        <Print>
          <div className="party-statement-print">
            <header className="party-print-header">
              <div>
                <h1>Swad Ambarsar De</h1>
                <p>ACCOUNT STATEMENT</p>
              </div>

              <div className="party-print-type">
                {party.type === 'CUSTOMER'
                  ? 'CUSTOMER'
                  : 'SUPPLIER'}
              </div>
            </header>

            <section className="party-print-details">
              <div>
                <span>Account Name</span>
                <strong>{party.name}</strong>

                <span>
                  Phone: {party.phone || 'Not provided'}
                </span>

                {party.address && (
                  <span>{party.address}</span>
                )}

                {party.gstin && (
                  <span>GSTIN: {party.gstin}</span>
                )}
              </div>

              <div>
                <span>Statement Period</span>
                <strong>
                  {showDate(from)} — {showDate(to)}
                </strong>

                <span>
                  Generated: {showDate(today())}
                </span>
              </div>
            </section>

            <section className="party-print-balances">
              <div>
                <span>Opening Balance</span>
                <strong>
                  {balanceText(party.type, data.opening)}
                </strong>
              </div>

              <div>
                <span>Closing Balance</span>
                <strong>
                  {balanceText(party.type, data.closing)}
                </strong>
              </div>
            </section>

            <h2 className="party-print-section-title">
              Transaction History
            </h2>

            <table className="party-print-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Particulars</th>
                  <th className="num">Debit</th>
                  <th className="num">Credit</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>

              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{showDate(r.date)}</td>

                    <td>
                      <strong>
                        {kinds[r.kind] || r.kind}
                      </strong>

                      {(r.reference || r.note) && (
                        <small>
                          {[r.reference, r.note]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      )}
                    </td>

                    <td className="num">
                      {Number(r.debit)
                        ? rupees(r.debit)
                        : '—'}
                    </td>

                    <td className="num">
                      {Number(r.credit)
                        ? rupees(r.credit)
                        : '—'}
                    </td>

                    <td className="num">
                      {rupees(r.balance)}
                    </td>
                  </tr>
                ))}

                {!data.rows.length && (
                  <tr>
                    <td
                      colSpan={5}
                      className="party-print-empty"
                    >
                      No transactions found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <footer className="party-print-footer">
              <p>
                This is a computer-generated account statement.
              </p>
              <p>Swad Ambarsar De</p>
            </footer>
          </div>
        </Print>
      )}

      {adding && (
        <EntryForm
          party={party}
          onClose={() => setAdding(false)}
          onDone={(message) => {
            setAdding(false);
            toast(message);
            reload();
            onChange();
          }}
        />
      )}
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

  const { data, error, reload } = useLoad(
    query('/owner/parties', {
      type,
      search,
      page,
    })
  );

  const parties = data?.items ?? [];

  const word =
    type === 'CUSTOMER' ? 'customer' : 'supplier';

  // Calculate balances from the currently loaded page.
  const outstanding = parties.reduce((sum, p) => {
    const balance = Number(p.balance || 0);

    if (type === 'CUSTOMER') {
      return sum + Math.max(0, balance);
    }

    return sum + Math.max(0, -balance);
  }, 0);

  const advance = parties.reduce((sum, p) => {
    const balance = Number(p.balance || 0);

    if (type === 'CUSTOMER') {
      return sum + Math.max(0, -balance);
    }

    return sum + Math.max(0, balance);
  }, 0);

  const stats = [
    {
      label: `Total ${word}s`,
      value: data?.total ?? 0,
      description: `${word}s matching your search`,
      icon: Users,
    },
    {
      label:
        type === 'CUSTOMER'
          ? 'Amount to receive'
          : 'Amount to pay',
      value: rupees(outstanding),
      description: 'Current page balances',
      icon: TrendingUp,
    },
    {
      label:
        type === 'CUSTOMER'
          ? 'Advance received'
          : 'Extra paid',
      value: rupees(advance),
      description: 'Current page balances',
      icon: TrendingDown,
    },
  ];

  return (
    <Page
      title={type === 'CUSTOMER' ? 'Customers' : 'Suppliers'}
      action={
        <Button
          disabled={!states}
          onClick={() =>
            setOpen({
              view: 'form',
              party: {},
            })
          }
        >
          <Plus size={18} />
          Add {word}
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
            {type === 'CUSTOMER'
              ? 'Customer directory'
              : 'Supplier directory'}
          </h3>

          <p className="mt-1 text-sm text-soft">
            Search and manage {word} information and accounts.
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
            aria-label={`Search ${word}s`}
            placeholder="Search by name or phone number..."
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Party table */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              All {word}s
            </h3>

            <p className="mt-1 text-xs text-soft">
              {data?.total ?? 0} records found
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            Page {page}
          </span>
        </div>

        {!data ? (
          <Note>{error || `Loading ${word}s…`}</Note>
        ) : !parties.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-xl bg-paper text-forest">
              {type === 'CUSTOMER' ? (
                <Users size={28} />
              ) : (
                <Building2 size={28} />
              )}
            </div>

            <p className="font-semibold text-ink">
              No {word}s found
            </p>

            <p className="mt-1 text-sm text-soft">
              Try another search or add a new {word}.
            </p>

            <Button
              className="mt-4"
              disabled={!states}
              onClick={() =>
                setOpen({
                  view: 'form',
                  party: {},
                })
              }
            >
              <Plus size={17} />
              Add {word}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[750px]">
              <thead>
                <tr>
                  <th>
                    {type === 'CUSTOMER'
                      ? 'Customer'
                      : 'Supplier'}
                  </th>
                  <th>Phone</th>
                  <th className="num">Account balance</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {parties.map((p) => {
                  const balance = Number(p.balance || 0);

                  const isDue =
                    type === 'CUSTOMER'
                      ? balance > 0
                      : balance < 0;

                  const isAdvance =
                    type === 'CUSTOMER'
                      ? balance < 0
                      : balance > 0;

                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="flex min-w-[180px] items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
                            {type === 'CUSTOMER' ? (
                              <UserRound size={18} />
                            ) : (
                              <Building2 size={18} />
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-ink">
                              {p.name}
                            </p>

                            <p className="mt-1 text-xs text-soft">
                              {type === 'CUSTOMER'
                                ? 'Customer account'
                                : 'Supplier account'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td>
                        {p.phone || (
                          <span className="text-soft">—</span>
                        )}
                      </td>

                      <td className="num">
                        <span
                          className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            isDue
                              ? 'bg-red-50 text-red-700'
                              : isAdvance
                                ? 'bg-green-50 text-green-700'
                                : 'bg-paper text-soft'
                          }`}
                        >
                          {balanceText(type, p.balance)}
                        </span>
                      </td>

                      <td>
                        <div className="flex justify-end gap-2">
                          <Button
                            onClick={() =>
                              setOpen({
                                view: 'statement',
                                party: p,
                              })
                            }
                          >
                            <FileText size={15} />
                            Account
                          </Button>

                          <Button
                            kind="plain"
                            disabled={!states}
                            onClick={() =>
                              setOpen({
                                view: 'form',
                                party: p,
                              })
                            }
                          >
                            <Pencil size={15} />
                            Edit
                          </Button>
                        </div>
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

      {/* Add / Edit form */}
      {open?.view === 'form' && (
        <PartyForm
          type={type}
          party={open.party}
          states={states}
          onClose={() => setOpen(null)}
          onDone={(message) => {
            setOpen(null);
            toast(message);
            reload();
          }}
        />
      )}

      {/* Account statement */}
      {open?.view === 'statement' && (
        <Statement
          party={open.party}
          onClose={() => setOpen(null)}
          onChange={reload}
        />
      )}
    </Page>
  );
}
