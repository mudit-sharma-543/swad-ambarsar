import { useState } from 'react';
import { api, query, rupees, showTime } from '../api';
import { Button, Field, Note, Page, Panel, useLoad, useSave } from '../ui';
import { Choose, Pager, useDebounced } from '../shared';

const fields = {
  orderNumber: ['Order number', ['order number', 'order no', 'order id', 'order', 'name']],
  name: ['Customer name', ['customer name', 'customer', 'shipping name', 'billing name']],
  phone: ['Phone', ['phone', 'shipping phone', 'mobile', 'phone number', 'billing phone']],
  address: ['Address', ['address', 'shipping address', 'shipping address1', 'shipping street']],
  state: ['State', ['state', 'shipping province name', 'shipping state', 'province']],
  product: ['Product', ['product', 'product name', 'lineitem name', 'item']],
  quantity: ['Quantity', ['quantity', 'qty', 'lineitem quantity']],
  price: ['Price for one', ['price', 'rate', 'lineitem price', 'unit price']],
  payment: ['Payment (optional)', ['financial status', 'payment status', 'payment']],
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
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  row.push(cell.trim()); rows.push(row);
  return rows.filter((r) => r.some(Boolean));
}

function group(rows, map) {
  const orders = new Map();
  for (const r of rows) {
    const v = (k) => (map[k] === '' ? '' : r[map[k]] ?? '');
    const orderNumber = v('orderNumber');
    if (!orders.has(orderNumber)) orders.set(orderNumber, { orderNumber, name: '', phone: '', address: '', state: '', payment: '', items: [] });
    const o = orders.get(orderNumber);
    for (const k of ['name', 'phone', 'address', 'state', 'payment']) o[k] ||= v(k);
    if (v('product')) o.items.push({ name: v('product'), quantity: v('quantity').replaceAll(',', ''), price: v('price').replace(/[^\d.]/g, '') });
  }
  return [...orders.values()].map((o) => ({
    ...o, paid: ['paid', 'prepaid'].includes(o.payment.trim().toLowerCase()),
    problem: !o.orderNumber ? 'Order number is missing' : !o.name ? 'Customer name is missing' : !o.address ? 'Address is missing' : !o.state ? 'State is missing'
      : !o.items.length || o.items.some((i) => !(Number(i.quantity) > 0) || i.price === '') ? 'Check quantity and price' : '',
  }));
}

export default function Online() {
  const [text, setText] = useState('');
  const [table, setTable] = useState(null);
  const [map, setMap] = useState({});
  const [check, setCheck] = useState(null);
  const [results, setResults] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const list = useLoad(query('/owner/online', { search: useDebounced(search.trim()), page }));

  const read = () => {
    const [head, ...rows] = parse(text);
    const names = head.map((h) => h.toLowerCase());
    setMap(Object.fromEntries(Object.entries(fields).map(([k, [, guesses]]) => {
      const found = guesses.map((g) => names.indexOf(g)).find((i) => i >= 0);
      return [k, found ?? ''];
    })));
    setTable({ head, rows }); setCheck(null); setResults(null);
  };
  const orders = table ? group(table.rows, map) : [];
  const names = [...new Set(orders.flatMap((o) => o.items.map((i) => i.name)))];
  const preview = useSave(async () => {
    const { data } = await api.post('/owner/online/check', { orderNumbers: orders.map((o) => o.orderNumber).filter(Boolean), names });
    setCheck(data);
  });
  const reason = (o) => (check?.duplicates.includes(o.orderNumber) ? 'Already imported' : o.problem || (o.items.some((i) => !check?.matches[i.name]) ? 'Match all products' : ''));
  const ready = check ? orders.filter((o) => !reason(o)) : [];
  const importing = useSave(async () => {
    const { data } = await api.post('/owner/online/import', {
      orders: ready.map(({ payment, problem, ...o }) => ({ ...o, items: o.items.map((i) => ({ ...i, productId: check.matches[i.name] })) })),
    }, { timeout: 180000 });
    setResults(data.results); setTable(null); setCheck(null); setText(''); list.reload();
  });
  const file = async (e) => { const f = e.target.files[0]; if (f) setText(await f.text()); };
  const problem = preview.error || importing.error;
  return (
    <Page title="Online orders">
      {results && (
        <Panel title={`${results.filter((r) => r.ok).length} of ${results.length} orders imported`}>
          <ul className="px-4 py-3">{results.filter((r) => !r.ok).map((r) => <li key={r.orderNumber} className="text-red-800">{r.orderNumber}: {r.message}</li>)}</ul>
        </Panel>
      )}
      {problem && <p role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-red-900">{problem}</p>}
      {!table && (
        <div className="mb-8 space-y-3">
          <Field label="Paste orders here, with the heading row"><textarea className="input min-h-48 py-2" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <Field label="Or choose a CSV file"><input type="file" accept=".csv,.tsv,.txt" onChange={file} /></Field>
          <Button disabled={!text.trim()} onClick={read}>Read orders</Button>
        </div>
      )}
      {table && !check && (
        <div className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Check the columns</h2>
          <div className="mb-4 grid gap-4 sm:grid-cols-3">{Object.entries(fields).map(([k, [label]]) => (
            <Choose key={k} label={label} value={map[k]} options={[['', 'Not in this data'], ...table.head.map((h, i) => [i, h || `Column ${i + 1}`])]}
              onChange={(e) => setMap({ ...map, [k]: e.target.value === '' ? '' : Number(e.target.value) })} />
          ))}</div>
          <div className="flex gap-2"><Button disabled={preview.busy || !names.length} onClick={() => preview.save()}>See preview</Button><Button kind="plain" onClick={() => setTable(null)}>Back</Button></div>
        </div>
      )}
      {check && (
        <>
          <Panel title="Match products"><table className="table"><tbody>{names.map((n) => (
            <tr key={n} className={check.matches[n] ? '' : 'bg-amber-50'}><td>{n}</td><td>
              <select className="input" aria-label={`Product for ${n}`} value={check.matches[n] ?? ''} onChange={(e) => setCheck({ ...check, matches: { ...check.matches, [n]: Number(e.target.value) || null } })}>
                <option value="">Choose product…</option>{check.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></td></tr>
          ))}</tbody></table></Panel>
          <Panel title="Orders"><table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>State</th><th className="num">Amount</th><th>Payment</th><th>Status</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.orderNumber}><td>{o.orderNumber}</td><td>{o.name}</td><td>{o.state}</td><td className="num">{rupees(o.items.reduce((s, i) => s + i.quantity * i.price, 0))}</td><td>{o.paid ? 'Paid' : 'Not paid'}</td>
                <td className={reason(o) ? 'text-red-800' : 'text-leaf'}>{reason(o) || 'Ready'}</td></tr>
            ))}</tbody>
          </table></Panel>
          <div className="mb-8 flex gap-2"><Button disabled={importing.busy || !ready.length} onClick={() => importing.save()}>{importing.busy ? 'Importing…' : `Import ${ready.length} orders`}</Button><Button kind="plain" onClick={() => setCheck(null)}>Back</Button></div>
        </>
      )}
      <input className="input mb-4" type="search" aria-label="Search orders" placeholder="Search imported orders" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <Panel title="Imported orders">
        {!list.data?.items.length ? <Note>{list.error || (list.data ? 'No online orders yet.' : 'Loading…')}</Note> : (
          <table className="table"><tbody>{list.data.items.map((o) => <tr key={o.id}><td className="font-semibold">{o.orderNumber}</td><td>{o.customerName}</td><td className="num">{rupees(o.total)}</td><td>{showTime(o.createdAt)}</td></tr>)}</tbody></table>
        )}
      </Panel>
      <Pager page={page} total={list.data?.total ?? 0} onPage={setPage} />
    </Page>
  );
}
