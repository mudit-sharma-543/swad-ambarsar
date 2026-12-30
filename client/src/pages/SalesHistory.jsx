
import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  FileText,
  IndianRupee,
  Printer,
  ReceiptText,
  Search,
  TrendingUp,
} from 'lucide-react';

import {
  api,
  errorText,
  query,
  rupees,
  showDate,
} from '../api';

import {
  Button,
  Note,
  Page,
  Panel,
} from '../ui';

import {
  methods,
  Pager,
  Print,
  useDebounced,
} from '../shared';

import { BillView } from './Billing';

const PAGE_SIZE = 20;

function SummaryCard({ label, value, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-soft">{label}</p>

        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-ink">{value}</p>

      <p className="mt-1 text-xs text-soft">{description}</p>
    </div>
  );
}

function paymentName(value) {
  return methods.find(([key]) => key === value)?.[1] || value || '—';
}

function SalesReport({ sales, from, to }) {
  const totalSales = sales.reduce(
    (sum, bill) => sum + Number(bill.total || 0),
    0
  );

  const totalReceived = sales.reduce(
    (sum, bill) => sum + Number(bill.received || 0),
    0
  );

  const outstanding = sales.reduce(
    (sum, bill) =>
      sum +
      Math.max(
        0,
        Number(bill.total || 0) - Number(bill.received || 0)
      ),
    0
  );

  return (
    <div className="sales-report-print">
      <div className="report-header">
        <div>
          <h1 className="report-brand">Swaad Ambarsar De</h1>
          <p>Sales report</p>
        </div>

        <div className="text-right">
          <p className="font-bold">Report period</p>
          <p>
            {from ? showDate(from) : 'All dates'}
            {' — '}
            {to ? showDate(to) : 'Present'}
          </p>
          <p className="mt-1 text-gray-500">
            Generated: {new Date().toLocaleDateString('en-IN')}
          </p>
        </div>
      </div>

      <h2 className="report-title">Sales summary</h2>

      <div className="report-summary">
        <div className="report-summary-box">
          <p className="report-summary-label">Total invoices</p>
          <p className="report-summary-value">{sales.length}</p>
        </div>

        <div className="report-summary-box">
          <p className="report-summary-label">Total billed</p>
          <p className="report-summary-value">{rupees(totalSales)}</p>
        </div>

        <div className="report-summary-box">
          <p className="report-summary-label">Amount received</p>
          <p className="report-summary-value">{rupees(totalReceived)}</p>
        </div>
      </div>

      <p>
        <strong>Outstanding amount:</strong> {rupees(outstanding)}
      </p>

      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Invoice number</th>
            <th>Customer</th>
            <th>Payment method</th>
            <th>Status</th>
            <th className="num">Total</th>
            <th className="num">Received</th>
          </tr>
        </thead>

        <tbody>
          {sales.map((bill) => (
            <tr key={bill.id}>
              <td>{showDate(bill.date)}</td>
              <td>{bill.number || '—'}</td>
              <td>{bill.customerName || 'Walk-in customer'}</td>
              <td>{paymentName(bill.paymentMethod)}</td>
              <td className={bill.status === 'CANCELLED' ? 'cancelled' : ''}>
                {bill.status}
              </td>
              <td className="num">{rupees(bill.total)}</td>
              <td className="num">{rupees(bill.received)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="report-footer">
        Swaad Ambarsar De · Sales report · Computer-generated report
      </div>
    </div>
  );
}

export default function SalesHistory() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [text, setText] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  // Existing invoice viewer
  const [viewing, setViewing] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const search = useDebounced(text.trim());

  // Load matching invoices.
  useEffect(() => {
    let active = true;

    async function loadSales() {
      setLoading(true);
      setError('');

      try {
        const first = await api.get(
          query('/owner/invoices', {
            search,
            page: 1,
          })
        );

        const all = [...(first.data.items ?? [])];
        const total = Number(first.data.total ?? all.length);

        let currentPage = 2;

        while (all.length < total) {
          const response = await api.get(
            query('/owner/invoices', {
              search,
              page: currentPage,
            })
          );

          const items = response.data.items ?? [];

          if (!items.length) break;

          all.push(...items);
          currentPage += 1;
        }

        if (active) {
          setSales(
            all.filter((bill) => bill.status !== 'DRAFT')
          );
          setPage(1);
        }
      } catch (e) {
        if (active) {
          setError(errorText(e));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadSales();

    return () => {
      active = false;
    };
  }, [search, reloadKey]);

  // Apply date filters.
  const filtered = useMemo(() => {
    return sales.filter((bill) => {
      const date = new Date(bill.date);

      if (from && date < new Date(`${from}T00:00:00`)) {
        return false;
      }

      if (to && date > new Date(`${to}T23:59:59.999`)) {
        return false;
      }

      return true;
    });
  }, [sales, from, to]);

  const totalAmount = filtered.reduce(
    (sum, bill) => sum + Number(bill.total || 0),
    0
  );

  const receivedAmount = filtered.reduce(
    (sum, bill) => sum + Number(bill.received || 0),
    0
  );

  const outstandingAmount = filtered.reduce(
    (sum, bill) =>
      sum +
      Math.max(
        0,
        Number(bill.total || 0) - Number(bill.received || 0)
      ),
    0
  );

  const visibleSales = filtered.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const printReport = () => {
    window.print();
  };

  return (
    <Page
      title="Sales history"
      action={
        <Button
          disabled={loading || !filtered.length}
          onClick={printReport}
        >
          <Printer size={18} />
          Print / Save PDF
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total sales"
          value={rupees(totalAmount)}
          description="Filtered billed amount"
          icon={IndianRupee}
        />

        <SummaryCard
          label="Invoices"
          value={filtered.length}
          description="Non-draft invoices"
          icon={ReceiptText}
        />

        <SummaryCard
          label="Amount received"
          value={rupees(receivedAmount)}
          description="Payments recorded"
          icon={TrendingUp}
        />

        <SummaryCard
          label="Outstanding"
          value={rupees(outstandingAmount)}
          description="Remaining invoice balances"
          icon={FileText}
        />
      </div>

      {/* Filters and sales records */}
      <Panel>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-soft"
            />

            <input
              className="input pl-9"
              type="search"
              placeholder="Search invoice or customer"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <label className="flex items-center gap-2">
            <CalendarDays size={17} className="shrink-0 text-soft" />

            <input
              className="input"
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="flex items-center gap-2">
            <CalendarDays size={17} className="shrink-0 text-soft" />

            <input
              className="input"
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <Button
            kind="plain"
            onClick={() => {
              setText('');
              setFrom('');
              setTo('');
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h3 className="font-semibold text-ink">
              Sales records
            </h3>

            <p className="mt-1 text-xs text-soft">
              Final and cancelled invoices. Drafts are excluded.
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs text-soft">
            {filtered.length} records
          </span>
        </div>

        {loading ? (
          <Note>Loading sales history…</Note>
        ) : error ? (
          <Note>{error}</Note>
        ) : !visibleSales.length ? (
          <div className="px-4 py-12 text-center">
            <ReceiptText
              size={32}
              className="mx-auto mb-3 text-soft"
            />

            <p className="font-semibold text-ink">
              No sales found
            </p>

            <p className="mt-1 text-sm text-soft">
              Try changing your search or date filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[850px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Payment method</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                  <th className="num">Received</th>
                </tr>
              </thead>

              <tbody>
                {visibleSales.map((bill) => (
                  <tr key={bill.id}>
                    <td>{showDate(bill.date)}</td>

                    {/* Click to open the existing invoice */}
                    <td>
                      <button
                        type="button"
                        onClick={() => setViewing(bill.id)}
                        className="font-semibold text-forest underline decoration-dotted underline-offset-4 hover:text-leaf"
                      >
                        {bill.number || '—'}
                      </button>
                    </td>

                    <td>
                      {bill.customerName || 'Walk-in customer'}
                    </td>

                    <td>{paymentName(bill.paymentMethod)}</td>

                    <td>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          bill.status === 'CANCELLED'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-green-50 text-green-700'
                        }`}
                      >
                        {bill.status}
                      </span>
                    </td>

                    <td className="num">{rupees(bill.total)}</td>
                    <td className="num">{rupees(bill.received)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && filtered.length > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pager
              page={page}
              total={filtered.length}
              size={PAGE_SIZE}
              onPage={setPage}
            />
          </div>
        )}
      </Panel>

      {/* Existing invoice viewer from Bills.jsx */}
      {viewing && (
        <BillView
          billId={viewing}
          onClose={() => setViewing(null)}
          onChange={() => setReloadKey((key) => key + 1)}
        />
      )}

      {/* Printable sales report */}
      {!loading && filtered.length > 0 && (
        <Print>
          <SalesReport
            sales={filtered}
            from={from}
            to={to}
          />
        </Print>
      )}
    </Page>
  );
}
