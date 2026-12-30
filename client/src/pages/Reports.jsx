import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, downloadCsv, errorText, qty, query, rupees, showDate, today } from '../api';
import { Button, Note, Page, Panel, useLoad, useToast } from '../ui';
import { Text } from '../shared';

export default function Reports() {
  const [from, setFrom] = useState(`${today().slice(0, 7)}-01`);
  const [to, setTo] = useState(today());
  const toast = useToast();
  const { data: d, error } = useLoad(query('/owner/reports', { from, to }));
  const stock = async () => {
    try {
      const { data } = await api.get('/owner/stock-report');
      downloadCsv('stock-report.csv', [['Product', 'SKU', 'Barcode', 'Category', 'Unit', 'Stock', 'Minimum', 'Value'], ...data.map((p) => [p.name, p.sku, p.barcode, p.category, p.unit, p.stockQty, p.minStock, p.value])]);
    } catch (e) { toast(errorText(e), true); }
  };
  const summary = d && [
    ['Sales after returns', d.sales], ['Returns', d.returns], ['Gross profit (before shop expenses)', d.profit], ['Purchases', d.purchases],
    ['CGST on sales', d.cgst], ['SGST on sales', d.sgst], ['IGST on sales', d.igst], ['GST on purchases', d.purchaseTax],
    ['To receive from customers (today)', d.toReceive], ['To pay to suppliers (today)', d.toPay],
  ];
  const sales = () => downloadCsv(`sales-${from}-${to}.csv`, [['Summary', 'Amount'], ...summary, [], ['Product', 'Quantity', 'Unit', 'Amount'], ...d.products.map((p) => [p.name, p.quantity, p.unit, Number(p.amount).toFixed(2)])]);
  return (
    <Page title="Reports" action={<><Button kind="plain" disabled={!d} onClick={sales}>Sales report</Button><Button kind="plain" onClick={stock}>Stock report</Button></>}>
      <div className="mb-5 grid max-w-md grid-cols-2 gap-3">
        <Text label="From" type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <Text label="To" type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
      </div>
      {!d ? <Note>{error || 'Loading…'}</Note> : (
        <>
          <Panel title="Summary"><table className="table"><tbody>{summary.map(([l, v]) => <tr key={l}><td>{l}</td><td className="num font-semibold">{rupees(v)}</td></tr>)}</tbody></table></Panel>
          <Panel title="Daily sales">{!d.daily.length ? <Note>No sales in these dates.</Note> : (
            <div className="h-72 p-4"><ResponsiveContainer>
              <BarChart data={d.daily.map((x) => ({ day: showDate(x.day).slice(0, 6), Sales: Number(x.amount) }))}>
                <CartesianGrid vertical={false} stroke="#e3dfd5" /><XAxis dataKey="day" /><YAxis width={80} tickFormatter={qty} /><Tooltip formatter={(v) => rupees(v)} /><Bar dataKey="Sales" fill="#2f6b4a" />
              </BarChart></ResponsiveContainer></div>
          )}</Panel>
          <Panel title="Sales by category"><table className="table"><tbody>{d.categories.map((c, i) => <tr key={i}><td>{c.name}</td><td className="num">{rupees(c.amount)}</td></tr>)}</tbody></table></Panel>
          <Panel title="Best selling products"><table className="table"><tbody>{d.products.map((p) => <tr key={p.productId}><td>{p.name}</td><td className="num">{qty(p.quantity)} {p.unit}</td><td className="num">{rupees(p.amount)}</td></tr>)}</tbody></table></Panel>
        </>
      )}
    </Page>
  );
}
