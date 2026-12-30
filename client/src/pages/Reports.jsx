
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  api,
  errorText,
  qty,
  query,
  rupees,
  showDate,
  today,
} from '../api';

import {
  Button,
  Note,
  Page,
  Panel,
  useLoad,
  useToast,
} from '../ui';

import { Print, Text } from '../shared';

import {
  IndianRupee,
  TrendingUp,
  ShoppingBag,
  RotateCcw,
  ReceiptText,
  Wallet,
  Package,
  CalendarDays,
  Printer,
} from 'lucide-react';

function SummaryCard({ label, value, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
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

function DetailCard({ title, children, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-lg bg-paper text-forest">
          <Icon size={18} />
        </div>
        <h3 className="font-semibold text-ink">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function FinancialRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <span className="text-sm text-soft">{label}</span>
      <span className="text-sm font-semibold text-ink">
        {rupees(value)}
      </span>
    </div>
  );
}

function PrintHeader({ title, subtitle }) {
  return (
    <header className="report-print-header">
      <div>
        <h1>Swad Ambarsar De</h1>
        <p>{title}</p>
      </div>

      <div className="report-print-badge">{subtitle}</div>
    </header>
  );
}

function PrintFooter() {
  return (
    <footer className="report-print-footer">
      <span>Computer-generated report</span>
      <strong>Swad Ambarsar De</strong>
    </footer>
  );
}

function SalesPrintReport({ data, from, to }) {
  const products = data.products || [];

  return (
    <div className="business-report-print">
      <PrintHeader
        title="SALES & FINANCIAL REPORT"
        subtitle="SALES REPORT"
      />

      <div className="report-print-meta">
        <div>
          <span>Report period</span>
          <strong>{showDate(from)} — {showDate(to)}</strong>
        </div>

        <div>
          <span>Generated on</span>
          <strong>{showDate(today())}</strong>
        </div>
      </div>

      <h2 className="report-print-section-title">
        Financial Overview
      </h2>

      <table className="report-print-table">
        <tbody>
          <tr>
            <th>Sales after returns</th>
            <td className="num">{rupees(data.sales)}</td>
          </tr>
          <tr>
            <th>Returns</th>
            <td className="num">{rupees(data.returns)}</td>
          </tr>
          <tr>
            <th>Gross profit</th>
            <td className="num">{rupees(data.profit)}</td>
          </tr>
          <tr>
            <th>Purchases</th>
            <td className="num">{rupees(data.purchases)}</td>
          </tr>
        </tbody>
      </table>

      <p className="report-print-note">
        Gross profit is before shop expenses.
      </p>

      <h2 className="report-print-section-title">GST Summary</h2>

      <table className="report-print-table">
        <tbody>
          <tr>
            <th>CGST on sales</th>
            <td className="num">{rupees(data.cgst)}</td>
          </tr>
          <tr>
            <th>SGST on sales</th>
            <td className="num">{rupees(data.sgst)}</td>
          </tr>
          <tr>
            <th>IGST on sales</th>
            <td className="num">{rupees(data.igst)}</td>
          </tr>
          <tr>
            <th>GST on purchases</th>
            <td className="num">{rupees(data.purchaseTax)}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="report-print-section-title">
        Outstanding Balances
      </h2>

      <table className="report-print-table">
        <tbody>
          <tr>
            <th>To receive from customers</th>
            <td className="num">{rupees(data.toReceive)}</td>
          </tr>
          <tr>
            <th>To pay to suppliers</th>
            <td className="num">{rupees(data.toPay)}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="report-print-section-title">
        Best-Selling Products
      </h2>

      <table className="report-print-table">
        <thead>
          <tr>
            <th>Product</th>
            <th className="num">Quantity</th>
            <th className="num">Sales Amount</th>
          </tr>
        </thead>

        <tbody>
          {products.length ? (
            products.map((p) => (
              <tr key={p.productId}>
                <td>{p.name}</td>
                <td className="num">
                  {qty(p.quantity)} {p.unit}
                </td>
                <td className="num">{rupees(p.amount)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={3} className="report-print-empty">
                No product sales available.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <PrintFooter />
    </div>
  );
}

function StockPrintReport({ data }) {
  return (
    <div className="business-report-print">
      <PrintHeader
        title="INVENTORY REPORT"
        subtitle="STOCK REPORT"
      />

      <div className="report-print-meta">
        <div>
          <span>Report date</span>
          <strong>{showDate(today())}</strong>
        </div>

        <div>
          <span>Total products</span>
          <strong>{data.length}</strong>
        </div>
      </div>

      <h2 className="report-print-section-title">
        Stock Inventory
      </h2>

      <table className="report-print-table stock-print-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>SKU / Barcode</th>
            <th>Category</th>
            <th className="num">Stock</th>
            <th className="num">Minimum</th>
            <th className="num">Stock Value</th>
          </tr>
        </thead>

        <tbody>
          {data.length ? (
            data.map((p, index) => (
              <tr key={`${p.sku || p.barcode || p.name}-${index}`}>
                <td>
                  <strong>{p.name}</strong>
                  <small>{p.unit}</small>
                </td>

                <td>
                  {p.sku || '—'}
                  <small>{p.barcode || '—'}</small>
                </td>

                <td>{p.category || '—'}</td>

                <td className="num">{qty(p.stockQty)}</td>
                <td className="num">{qty(p.minStock)}</td>
                <td className="num">{rupees(p.value)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="report-print-empty">
                No stock records available.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <PrintFooter />
    </div>
  );
}

export default function Reports() {
  const [from, setFrom] = useState(
    `${today().slice(0, 7)}-01`
  );

  const [to, setTo] = useState(today());

  const [printMode, setPrintMode] = useState(null);
  const [stockData, setStockData] = useState(null);
  const [loadingStock, setLoadingStock] = useState(false);

  const toast = useToast();

  const { data: d, error } = useLoad(
    query('/owner/reports', { from, to })
  );

  useEffect(() => {
    if (!printMode) return;

    const timer = window.setTimeout(() => {
      window.print();
      setPrintMode(null);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [printMode]);

  const printSales = () => {
    if (!d) return;
    setPrintMode('sales');
  };

  const printStock = async () => {
    setLoadingStock(true);

    try {
      const { data } = await api.get('/owner/stock-report');

      setStockData(data);
      setPrintMode('stock');
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setLoadingStock(false);
    }
  };

  const chartData = d?.daily.map((x) => ({
    day: showDate(x.day).slice(0, 6),
    Sales: Number(x.amount),
  })) ?? [];

  const maxCategory = Math.max(
    1,
    ...(d?.categories ?? []).map((c) => Number(c.amount))
  );

  const mainStats = d && [
    {
      label: 'Sales after returns',
      value: rupees(d.sales),
      description: 'Net sales for selected period',
      icon: IndianRupee,
    },
    {
      label: 'Gross profit',
      value: rupees(d.profit),
      description: 'Before shop expenses',
      icon: TrendingUp,
    },
    {
      label: 'Purchases',
      value: rupees(d.purchases),
      description: 'Stock purchase amount',
      icon: ShoppingBag,
    },
    {
      label: 'Returns',
      value: rupees(d.returns),
      description: 'Customer returns',
      icon: RotateCcw,
    },
  ];

  return (
    <>
      <Page
        title="Reports"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              kind="plain"
              disabled={!d}
              onClick={printSales}
            >
              <Printer size={17} />
              Sales PDF / Print
            </Button>

            <Button
              kind="plain"
              disabled={loadingStock}
              onClick={printStock}
            >
              <Package size={17} />
              {loadingStock ? 'Preparing…' : 'Stock PDF / Print'}
            </Button>
          </div>
        }
      >
        <div className="mb-6 rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <CalendarDays size={19} className="text-forest" />

            <div>
              <h3 className="font-semibold text-ink">
                Report period
              </h3>
              <p className="text-xs text-soft">
                Select the dates for your financial report.
              </p>
            </div>
          </div>

          <div className="grid max-w-xl gap-4 sm:grid-cols-2">
            <Text
              label="From"
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                if (e.target.value) setFrom(e.target.value);
              }}
            />

            <Text
              label="To"
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                if (e.target.value) setTo(e.target.value);
              }}
            />
          </div>
        </div>

        {!d ? (
          <Note>{error || 'Loading report…'}</Note>
        ) : (
          <>
            <div className="mb-6">
              <div className="mb-3">
                <h3 className="font-semibold text-ink">
                  Financial overview
                </h3>
                <p className="mt-1 text-xs text-soft">
                  Performance from {showDate(from)} to {showDate(to)}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {mainStats.map((stat) => (
                  <SummaryCard key={stat.label} {...stat} />
                ))}
              </div>
            </div>

            <div className="mb-6 grid gap-4 lg:grid-cols-2">
              <DetailCard title="GST summary" icon={ReceiptText}>
                <FinancialRow label="CGST on sales" value={d.cgst} />
                <FinancialRow label="SGST on sales" value={d.sgst} />
                <FinancialRow label="IGST on sales" value={d.igst} />
                <FinancialRow label="GST on purchases" value={d.purchaseTax} />
              </DetailCard>

              <DetailCard title="Outstanding balances" icon={Wallet}>
                <FinancialRow
                  label="To receive from customers (today)"
                  value={d.toReceive}
                />
                <FinancialRow
                  label="To pay to suppliers (today)"
                  value={d.toPay}
                />
              </DetailCard>
            </div>

            <div className="mb-6">
              <Panel title="Daily sales">
                {!chartData.length ? (
                  <Note>No sales in these dates.</Note>
                ) : (
                  <div className="h-80 w-full p-3 sm:p-5">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        margin={{
                          top: 10,
                          right: 12,
                          left: 8,
                          bottom: 5,
                        }}
                      >
                        <CartesianGrid
                          vertical={false}
                          stroke="#e3dfd5"
                          strokeDasharray="4 4"
                        />

                        <XAxis
                          dataKey="day"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: '#646a64', fontSize: 12 }}
                          minTickGap={20}
                        />

                        <YAxis
                          width={75}
                          tickFormatter={qty}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: '#646a64', fontSize: 12 }}
                        />

                        <Tooltip
                          cursor={{ fill: '#f5f2eb' }}
                          formatter={(value) => [
                            rupees(value),
                            'Sales',
                          ]}
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #e3dfd5',
                          }}
                        />

                        <Bar
                          dataKey="Sales"
                          fill="#2f6b4a"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={42}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <Panel title="Sales by category">
                {!d.categories.length ? (
                  <Note>No category sales available.</Note>
                ) : (
                  <div className="space-y-5 p-4">
                    {d.categories
                      .slice()
                      .sort(
                        (a, b) =>
                          Number(b.amount) - Number(a.amount)
                      )
                      .map((c, index) => {
                        const amount = Number(c.amount);
                        const percentage =
                          (amount / maxCategory) * 100;

                        return (
                          <div key={`${c.name}-${index}`}>
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <span className="text-sm font-medium text-ink">
                                {c.name}
                              </span>

                              <span className="text-sm font-semibold text-ink">
                                {rupees(c.amount)}
                              </span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-paper">
                              <div
                                className="h-full rounded-full bg-leaf"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </Panel>

              <Panel title="Best-selling products">
                {!d.products.length ? (
                  <Note>No product sales available.</Note>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table min-w-[420px]">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th className="num">Quantity</th>
                          <th className="num">Sales</th>
                        </tr>
                      </thead>

                      <tbody>
                        {d.products.map((p, index) => (
                          <tr key={p.productId}>
                            <td>
                              <div className="flex items-center gap-3">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-paper text-xs font-bold text-forest">
                                  {index + 1}
                                </span>

                                <span className="font-medium text-ink">
                                  {p.name}
                                </span>
                              </div>
                            </td>

                            <td className="num whitespace-nowrap">
                              {qty(p.quantity)} {p.unit}
                            </td>

                            <td className="num whitespace-nowrap font-semibold">
                              {rupees(p.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          </>
        )}
      </Page>

      <Print>
        {printMode === 'sales' && d && (
          <SalesPrintReport
            data={d}
            from={from}
            to={to}
          />
        )}

        {printMode === 'stock' && stockData && (
          <StockPrintReport data={stockData} />
        )}
      </Print>
    </>
  );
}
