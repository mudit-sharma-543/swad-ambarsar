
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { Plus, Printer, Trash2, History, Package } from 'lucide-react';
import { api, clean, errorText, qty, rupees } from '../api';
import { Button, Field, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { treeOrder } from './Categories';
import JsBarcode from 'jsbarcode';

const showDate = (value) => value
  ? new Date(value).toLocaleDateString('en-IN')
  : '—';

function ProductForm({ product, categories, units, onDone, onClose }) {
  const isNew = !product.id;
  const { register, handleSubmit } = useForm({
    defaultValues: isNew ? { tracksExpiry: true, minStock: 0 } : {
      name: product.name, sku: product.sku, categoryId: product.categoryId,
      hsnCode: product.hsnCode ?? '', description: product.description ?? '',
      purchasePrice: product.purchasePrice, sellingPrice: product.sellingPrice,
      gstRate: product.gstRate, minStock: product.minStock, tracksExpiry: product.tracksExpiry,
    },
  });

  const { save, busy, error } = useSave(async (values) => {
    if (isNew) await api.post('/owner/products', clean(values));
    else await api.patch(`/owner/products/${product.id}`, clean(values));
    onDone('Product saved.');
  });

  const number = { type: 'number', min: 0, className: 'input', required: true };

  return (
    <Modal title={isNew ? 'Add product' : 'Edit product'} onClose={onClose}>
      <form onSubmit={handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Product name">
              <input className="input" required maxLength={150} {...register('name')} />
            </Field>
          </div>

          <Field label="Category">
            <select className="input" required {...register('categoryId')}>
              <option value="">Choose…</option>
              {treeOrder(categories).map((c) => (
                <option key={c.id} value={c.id}>{c.path}</option>
              ))}
            </select>
          </Field>

          {isNew && (
            <Field label="Unit" hint="This cannot be changed later.">
              <select className="input" required {...register('unitId')}>
                <option value="">Choose…</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Purchase price (₹)" hint="Before GST">
            <input {...number} step="0.01" {...register('purchasePrice')} />
          </Field>

          <Field label="Selling price (₹)" hint="Including GST">
            <input {...number} step="0.01" {...register('sellingPrice')} />
          </Field>

          <Field label="GST rate (%)">
            <input {...number} max={100} step="0.01" {...register('gstRate')} />
          </Field>

          <Field label="HSN code">
            <input className="input" pattern="[0-9]{4,8}" title="4 to 8 digits" {...register('hsnCode')} />
          </Field>

          <Field label="Minimum stock" hint="You get a low stock alert at this level.">
            <input {...number} step="0.001" {...register('minStock')} />
          </Field>

          <Field label="SKU" hint={isNew ? 'Leave empty to create one.' : undefined}>
            <input className="input" maxLength={40} {...register('sku')} />
          </Field>

          {isNew && (
            <Field label="Barcode" hint="Leave empty to create one.">
              <input className="input" maxLength={40} {...register('barcode')} />
            </Field>
          )}

          <Field label="Description">
            <input className="input" maxLength={500} {...register('description')} />
          </Field>
        </div>

        <label className="mt-4 flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-leaf" {...register('tracksExpiry')} />
          This product has an expiry date
        </label>

        <FormEnd busy={busy} error={error} label="Save product" />
      </form>
    </Modal>
  );
}

function AddStock({ product, onDone, onClose }) {
  const requestId = useRef(crypto.randomUUID());

  const { register, handleSubmit } = useForm({
    defaultValues: {
      type: 'STOCK_IN',
      purchasePrice: product.purchasePrice,
    },
  });

  const { save, busy, error } = useSave(async ({ type, quantity, ...batch }) => {
    const { data } = await api.post('/owner/stock', {
      requestId: requestId.current,
      productId: product.id,
      type,
      quantity,
      reason: type === 'OPENING' ? 'Opening stock' : 'Stock added by owner',
      batch: clean(batch),
    });

    onDone(data.alreadySaved ? 'This entry was already saved.' : 'Stock added.');
  });

  return (
    <Modal title={`Add stock: ${product.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit(save)}>
        <p className="mb-4 text-soft">
          Bought from a supplier? Use Purchases instead, so the supplier account is updated too.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select className="input" {...register('type')}>
              <option value="STOCK_IN">New stock</option>
              <option value="OPENING">Opening stock</option>
            </select>
          </Field>

          <Field label={`Quantity (${product.unit.name})`}>
            <input className="input" type="number" min="0"
              step={product.unit.allowsDecimal ? '0.001' : '1'} required {...register('quantity')} />
          </Field>

          {product.tracksExpiry && (
            <Field label="Expiry date">
              <input className="input" type="date" required {...register('expiryDate')} />
            </Field>
          )}

          <Field label="Manufacturing date (optional)">
            <input className="input" type="date" {...register('mfgDate')} />
          </Field>

          <Field label="Batch number (optional)">
            <input className="input" maxLength={60} {...register('batchNumber')} />
          </Field>

          <Field label="Purchase price (₹)">
            <input className="input" type="number" min="0" step="0.01" required {...register('purchasePrice')} />
          </Field>
        </div>

        <FormEnd busy={busy} error={error} label="Add stock" />
      </form>
    </Modal>
  );
}

function Barcode({ value }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!value || !ref.current) return;

    JsBarcode(ref.current, value, {
      format: 'CODE128',
      width: 1.5,
      height: 40,
      fontSize: 14,
      margin: 0,
    });
  }, [value]);

  return <svg ref={ref} />;
}

function Labels({ product, onClose }) {
  const [count, setCount] = useState(1);
  const total = Math.min(Math.max(Number(count) || 1, 1), 200);

  return (
    <Modal title="Print barcode labels" onClose={onClose}>
      <div className="mb-4 flex flex-col items-center gap-2 rounded-md border border-line p-4">
        <p className="font-semibold">{product.name}</p>
        <Barcode value={product.barcode} />
      </div>

      <Field label="How many labels?" hint="Label size is 50 × 25 mm. Up to 200 at a time.">
        <input className="input" type="number" min="1" max="200"
          value={count} onChange={(e) => setCount(e.target.value)} />
      </Field>

      <Button className="mt-4 w-full" onClick={() => window.print()}>
        <Printer size={20} /> Print
      </Button>

      {createPortal(
        <div className="print-sheet">
          {Array.from({ length: total }, (_, i) => (
            <div className="label" key={i}>
              <p>{product.name}</p>
              <Barcode value={product.barcode} />
            </div>
          ))}
        </div>,
        document.body
      )}
    </Modal>
  );
}

function BatchLabels({ product, batch, onClose }) {
  return (
    <Modal title="Print batch barcode" onClose={onClose}>
      <div className="mb-4 flex flex-col items-center gap-2 rounded-md border border-line p-4">
        <p className="font-semibold">{product.name}</p>
        <p className="text-sm text-soft">Batch: {batch.batchNumber}</p>
        <Barcode value={batch.barcode} />
        <p className="text-xs text-soft">{batch.barcode}</p>
      </div>

      <Button className="w-full" onClick={() => window.print()}>
        <Printer size={20} /> Print batch label
      </Button>

      {createPortal(
        <div className="print-sheet">
          <div className="label">
            <p>{product.name}</p>
            <p>Batch: {batch.batchNumber}</p>
            <Barcode value={batch.barcode} />
          </div>
        </div>,
        document.body
      )}
    </Modal>
  );
}

function BatchHistory({ batchId, product, batch, onClose }) {
  const { data, error } = useLoad(`/owner/batches/${batchId}/history`);

  return (
    <Modal title={`Batch history: ${batch.batchNumber}`} onClose={onClose}>
      <div className="mb-4 rounded-md border border-line p-3">
        <p className="font-semibold">{product.name}</p>
        <p className="text-sm text-soft">Batch: {batch.batchNumber}</p>
        <p className="text-sm text-soft">Barcode: {batch.barcode}</p>
      </div>

      {!data ? (
        <Note>{error || 'Loading history…'}</Note>
      ) : !data.movements?.length ? (
        <Note>No stock additions or sales recorded for this batch.</Note>
      ) : (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Movement</th>
                <th className="num">Quantity</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {data.movements.map((movement) => (
                <tr key={movement.id}>
                  <td>{showDate(movement.date)}</td>
                  <td>
                    {movement.type === 'SALE' ? 'Stock sold' : 'Stock added'}
                  </td>
                  <td className="num">
                    {qty(movement.quantity)} {product.unit.name}
                  </td>
                  <td>{movement.user}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function BatchDetails({ productId, onClose }) {
  const { data, error, reload } = useLoad(`/owner/products/${productId}/batches`);
  const [history, setHistory] = useState(null);
  const [printing, setPrinting] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const toast = useToast();

  const product = data?.product;
  const batches = data?.batches ?? [];

  const statusLabel = (batch) => {
    if (batch.status === 'ARCHIVED') return 'Archived';
    if (batch.status === 'PENDING_CHECK') return 'Pending check';
    if (batch.status !== 'ACTIVE') return batch.status.replaceAll('_', ' ');
    if (Number(batch.qtyRemaining) <= 0) return 'Out of stock';
    if (batch.expiryDate && new Date(batch.expiryDate) < new Date()) return 'Expired';
    return 'Active';
  };

  const archiveBatch = async (batch) => {
    if (Number(batch.qtyRemaining) > 0 || batch.status === 'ARCHIVED') return;

    const confirmed = window.confirm(
      `Archive batch ${batch.batchNumber}?\n\nIts history and invoice records will be preserved.`
    );

    if (!confirmed) return;

    try {
      setArchiving(batch.id);
      await api.patch(`/owner/batches/${batch.id}/archive`);
      toast('Batch archived successfully.');
      await reload();
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setArchiving(null);
    }
  };

  return (
    <Modal title={`Batches: ${product?.name ?? 'Loading…'}`} onClose={onClose}>
      {!data ? (
        <Note>{error || 'Loading batches…'}</Note>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-line p-3">
              <p className="text-sm text-soft">Total batches</p>
              <p className="text-xl font-semibold">{batches.length}</p>
            </div>
            <div className="rounded-md border border-line p-3">
              <p className="text-sm text-soft">Total stock</p>
              <p className="text-xl font-semibold">
                {qty(product.stockQty)} {product.unit.name}
              </p>
            </div>
            <div className="rounded-md border border-line p-3">
              <p className="text-sm text-soft">Product barcode</p>
              <p className="break-all text-sm font-medium">{product.barcode}</p>
            </div>
          </div>

          {!batches.length ? (
            <Note>No batches found for this product.</Note>
          ) : (
            <div className="space-y-4">
              {batches.map((batch) => (
                <div key={batch.id} className="rounded-lg border border-line p-4">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        Batch: {batch.batchNumber}
                      </p>
                      <p className="break-all text-sm text-soft">
                        Barcode: {batch.barcode}
                      </p>
                    </div>
                    <span className="rounded-md bg-paper px-3 py-1 text-sm font-medium">
                      {statusLabel(batch)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-soft">Received quantity</p>
                      <p className="font-semibold">
                        {qty(batch.qtyReceived)} {product.unit.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-soft">Remaining quantity</p>
                      <p className="font-semibold">
                        {qty(batch.qtyRemaining)} {product.unit.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-soft">Purchase price</p>
                      <p className="font-semibold">{rupees(batch.purchasePrice)}</p>
                    </div>
                    <div>
                      <p className="text-soft">Manufacturing date</p>
                      <p className="font-semibold">{showDate(batch.mfgDate)}</p>
                    </div>
                    <div>
                      <p className="text-soft">Expiry date</p>
                      <p className="font-semibold">{showDate(batch.expiryDate)}</p>
                    </div>
                    <div>
                      <p className="text-soft">Received date</p>
                      <p className="font-semibold">{showDate(batch.receivedAt)}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button kind="plain" onClick={() => setPrinting(batch)}>
                      <Printer size={16} /> Print label
                    </Button>

                    <Button kind="plain" onClick={() => setHistory(batch)}>
                      <History size={16} /> View history
                    </Button>

                    {Number(batch.qtyRemaining) <= 0 &&
                      batch.status !== 'ARCHIVED' && (
                        <Button
                          kind="danger"
                          disabled={archiving === batch.id}
                          onClick={() => archiveBatch(batch)}
                        >
                          <Trash2 size={16} />
                          {archiving === batch.id ? 'Archiving…' : 'Archive batch'}
                        </Button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button kind="plain" className="mt-4 w-full" onClick={reload}>
            Refresh batches
          </Button>
        </>
      )}

      {history && product && (
        <BatchHistory
          batchId={history.id}
          product={product}
          batch={history}
          onClose={() => setHistory(null)}
        />
      )}

      {printing && product && (
        <BatchLabels
          product={product}
          batch={printing}
          onClose={() => setPrinting(null)}
        />
      )}
    </Modal>
  );
}

export default function Products() {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);

  const toast = useToast();

  const categories = useLoad('/owner/categories').data ?? [];
  const units = useLoad('/owner/units').data ?? [];

  const { data, error, reload } = useLoad(
    `/owner/products?${new URLSearchParams(clean({ search, categoryId, page }))}`
  );

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(t);
  }, [typed]);

  const close = () => setOpen(null);

  const done = (message) => {
    close();
    toast(message);
    reload();
  };

  const remove = async (p) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${p.name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/owner/products/${p.id}`);
      done('Product deleted successfully.');
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 25));

  return (
    <Page
      title="Products and stock"
      action={
        <Button onClick={() => setOpen({ view: 'form', product: {} })}>
          <Plus size={20} /> Add product
        </Button>
      }
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_260px]">
        <input
          className="input"
          type="search"
          aria-label="Search products"
          placeholder="Search name, SKU or barcode"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />

        <select
          className="input"
          aria-label="Category"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {treeOrder(categories).map((c) => (
            <option key={c.id} value={c.id}>{c.path}</option>
          ))}
        </select>
      </div>

      <Panel>
        {!data?.items.length ? (
          <Note>{error || (data ? 'No products found.' : 'Loading…')}</Note>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="num">In stock</th>
                  <th className="num">Buy</th>
                  <th className="num">Sell</th>
                  <th />
                </tr>
              </thead>

              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button
                        type="button"
                        className="text-left font-semibold text-forest underline-offset-2 hover:underline"
                        onClick={() => setOpen({ view: 'batches', product: p })}
                      >
                        {p.name}
                      </button>
                      <br />
                      <span className="text-sm text-soft">{p.barcode}</span>
                    </td>

                    <td>{p.category.name}</td>

                    <td className={`num font-semibold ${
                      Number(p.minStock) > 0 && Number(p.stockQty) <= Number(p.minStock)
                        ? 'text-red-800'
                        : ''
                    }`}>
                      {qty(p.stockQty)} {p.unit.name}
                    </td>

                    <td className="num">{rupees(p.purchasePrice)}</td>
                    <td className="num">{rupees(p.sellingPrice)}</td>

                    <td className="num space-x-2">
                      <Button onClick={() => setOpen({ view: 'stock', product: p })}>
                        Add stock
                      </Button>

                      <Button kind="plain" onClick={() => setOpen({ view: 'form', product: p })}>
                        Edit
                      </Button>

                      <Button kind="plain" onClick={() => setOpen({ view: 'labels', product: p })}>
                        Labels
                      </Button>

                      <Button kind="danger" onClick={() => remove(p)}>
                        <Trash2 size={16} /> Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <Button kind="plain" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          Page {page} of {pages}
          <Button kind="plain" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}

      {open?.view === 'form' && (
        <ProductForm
          product={open.product}
          categories={categories}
          units={units}
          onDone={done}
          onClose={close}
        />
      )}

      {open?.view === 'stock' && (
        <AddStock product={open.product} onDone={done} onClose={close} />
      )}

      {open?.view === 'labels' && (
        <Labels product={open.product} onClose={close} />
      )}

      {open?.view === 'batches' && (
        <BatchDetails
          productId={open.product.id}
          onClose={close}
        />
      )}
    </Page>
  );
}
