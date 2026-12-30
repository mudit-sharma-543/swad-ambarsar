
import { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Plus,
  Printer,
  ReceiptText,
  IndianRupee,
  CheckCircle2,
  FileClock,
} from 'lucide-react';
import { api, clean, errorText, qty, query, rupees, showDate } from '../api';
import { Button, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';
import { Choose, methods, Pager, PartyPicker, Print, ProductPicker, Text, useDebounced } from '../shared';

const Line = ({ label, value }) => (
  <tr>
    <td>{label}</td>
    <td className="num">{rupees(value)}</td>
  </tr>
);

function BillPaper({ bill, states }) {
  const gst = bill.type === 'GST';
  const b = bill.business;
  const due = Number(bill.total) - Number(bill.received);

  return (
    <div className="bill">
      <h1 className="text-xl font-bold">{b.name}</h1>
      <p>{b.address}{b.phone && `, Phone ${b.phone}`}</p>
      {b.gstin && <p>GSTIN: {b.gstin}</p>}

      <p className="mt-3 text-lg font-bold">
        {gst ? 'Tax Invoice' : 'Bill of Supply'}
        {bill.status === 'CANCELLED' && ' (Cancelled)'}
      </p>

      <p>No: <strong>{bill.number}</strong> | Date: {showDate(bill.date)}</p>
      <p className="mt-2">To: <strong>{bill.customerName}</strong> {bill.customerPhone}</p>
      <p>{bill.customerAddress}</p>
      {bill.customerGstin && <p>GSTIN: {bill.customerGstin}</p>}

      <p>
        Place of supply: {states?.[bill.stateCode]} ({bill.stateCode})
        {gst && ' | Reverse charge: No'}
      </p>

      <table>
        <thead>
          <tr>
            <th>Item</th>
            {gst && <th>HSN</th>}
            <th className="num">Qty</th>
            <th className="num">Rate</th>
            <th className="num">Discount</th>
            {gst && <>
              <th className="num">Taxable</th>
              <th className="num">GST</th>
            </>}
            <th className="num">Amount</th>
          </tr>
        </thead>

        <tbody>
          {bill.items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.name}
                {i.batch?.batchNumber && (
                  <small> (Batch: {i.batch.batchNumber})</small>
                )}
              </td>
              {gst && <td>{i.hsnCode}</td>}
              <td className="num">{qty(i.quantity)} {i.unit}</td>
              <td className="num">{rupees(i.rate)}</td>
              <td className="num">{rupees(i.discount)}</td>
              {gst && <>
                <td className="num">{rupees(i.taxable)}</td>
                <td className="num">{Number(i.gstRate)}%</td>
              </>}
              <td className="num">{rupees(i.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ width: 280, marginLeft: 'auto' }}>
        <tbody>
          <Line label="Subtotal" value={bill.subtotal} />
          {Number(bill.discount) > 0 && (
            <Line label="Discount" value={bill.discount} />
          )}
          {gst && <Line label="Taxable value" value={bill.taxable} />}
          {gst && (
            Number(bill.igst) > 0
              ? <Line label="IGST" value={bill.igst} />
              : <>
                  <Line label="CGST" value={bill.cgst} />
                  <Line label="SGST" value={bill.sgst} />
                </>
          )}
          {Number(bill.roundOff) !== 0 && (
            <Line label="Round off" value={bill.roundOff} />
          )}
          <tr>
            <th>Total</th>
            <th className="num">{rupees(bill.total)}</th>
          </tr>
          <Line
            label={`Received (${methods.find(([k]) => k === bill.paymentMethod)?.[1]})`}
            value={bill.received}
          />
          {due > 0 && (
            <Line label="Balance on this bill" value={due} />
          )}
        </tbody>
      </table>

      {gst && <p>Rates include GST.</p>}

      {bill.creditNotes.map((n) => (
        <p key={n.id}>
          Credit note {n.number}, {showDate(n.date)}: {rupees(n.amount)}.
          {' '}{n.items.map((i) => `${i.name} × ${qty(i.quantity)}`).join(', ')}.
          {' '}{n.reason}
        </p>
      ))}

      {b.note && <p className="mt-3">{b.note}</p>}
      <p className="mt-10 text-right">
        For {b.name}<br /><br />Authorised signatory
      </p>
    </div>
  );
}

function ReturnForm({ bill, onDone, onClose }) {
  const [amounts, setAmounts] = useState({});
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState('');

  const { save, busy, error } = useSave(async (cancel) => {
    await api.post(`/owner/invoices/${bill.id}/return`, {
      cancel,
      reason,
      ...(refund ? { refund } : {}),
      items: Object.entries(amounts)
        .filter(([, q]) => q)
        .map(([itemId, quantity]) => ({ itemId, quantity })),
    });

    onDone();
  });

  return (
    <Modal title={`Return items: ${bill.number}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
        className="space-y-4"
      >
        {bill.items.map((i) => {
          const left = Number(
            (Number(i.quantity) - Number(i.returnedQty)).toFixed(3)
          );

          return left > 0 && (
            <Text
              key={i.id}
              label={`${i.name}${i.batch?.batchNumber ? ` (Batch ${i.batch.batchNumber})` : ''} (up to ${qty(left)} ${i.unit})`}
              type="number"
              min="0"
              max={left}
              step="0.001"
              value={amounts[i.id] ?? ''}
              onChange={(e) =>
                setAmounts({ ...amounts, [i.id]: e.target.value })
              }
            />
          );
        })}

        <Text
          label="Reason"
          required
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        {bill.customerId ? (
          <Text
            label="Money given back now (₹)"
            hint="The rest is adjusted in the customer's account."
            type="number"
            min="0"
            step="0.01"
            value={refund}
            onChange={(e) => setRefund(e.target.value)}
          />
        ) : (
          <p>Give the full return amount back to the customer.</p>
        )}

        <p className="text-soft">
          Returned items go back into stock. If they are damaged, remove them from the Expiry page.
        </p>

        <FormEnd busy={busy} error={error} label="Save return" />

        <Button
          kind="danger"
          className="w-full"
          disabled={busy || !reason.trim()}
          onClick={() =>
            window.confirm('Cancel the full bill?') && save(true)
          }
        >
          Cancel full bill
        </Button>
      </form>
    </Modal>
  );
}

function BillView({ billId, onClose, onChange }) {
  const { data: bill, error, reload } = useLoad(`/owner/invoices/${billId}`);
  const states = useLoad('/owner/settings').data?.states;
  const [returning, setReturning] = useState(false);

  const share = () => {
    const phone = (bill.customerPhone ?? '').replace(/\D/g, '').slice(-10);

    const text = `${bill.business.name}
Bill ${bill.number}, ${showDate(bill.date)}
${bill.items.map((i) => `${i.name} × ${qty(i.quantity)}: ${rupees(i.net)}`).join('\n')}
Total: ${rupees(bill.total)}
Received: ${rupees(bill.received)}`;

    window.open(
      `https://wa.me/${phone.length === 10 ? `91${phone}` : ''}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener'
    );
  };

  if (!bill) {
    return (
      <Modal title="Bill" onClose={onClose}>
        <Note>{error || 'Loading…'}</Note>
      </Modal>
    );
  }

  return (
    <Modal title={bill.number} onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={() => window.print()}>
          <Printer size={20} />Print or PDF
        </Button>

        <Button kind="plain" onClick={share}>
          <MessageCircle size={20} />WhatsApp
        </Button>

        {bill.status === 'FINAL' && (
          <Button kind="plain" onClick={() => setReturning(true)}>
            Return or cancel
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <BillPaper bill={bill} states={states} />
      </div>

      <Print>
        <BillPaper bill={bill} states={states} />
      </Print>

      {returning && (
        <ReturnForm
          bill={bill}
          onClose={() => setReturning(false)}
          onDone={() => {
            setReturning(false);
            reload();
            onChange();
          }}
        />
      )}
    </Modal>
  );
}

function NewBill({ draft, onDone, onBack }) {
  const requestId = useRef(crypto.randomUUID());

  const [type, setType] = useState(draft?.type ?? 'GST');
  const [customer, setCustomer] = useState(draft?.customer ?? null);

  const [customerName, setCustomerName] = useState(
    draft && !draft.customerId ? draft.customerName : ''
  );

  const [items, setItems] = useState(() =>
    (draft?.items ?? []).map((i) => ({
      rowId: crypto.randomUUID(),
      productId: i.productId,
      batchId: i.batchId ?? null,
      batchNumber: i.batch?.batchNumber ?? i.batchNumber ?? null,
      name: i.name,
      unit: i.unit,
      quantity: i.quantity,
      rate: i.rate,
      discountType: 'AMOUNT',
      discount: i.discount,
    }))
  );

  const [discountType, setDiscountType] = useState('AMOUNT');
  const [discount, setDiscount] = useState('');
  const [received, setReceived] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');

  const [preview, setPreview] = useState({
    key: '',
    totals: null,
    error: '',
  });

  const change = (rowId, key, value) =>
    setItems((old) =>
      old.map((i) =>
        i.rowId === rowId ? { ...i, [key]: value } : i
      )
    );

  // Merge only when both product and batch are the same.
  const add = (p) => setItems((old) => {
    const batchId = p.batchId ?? null;

    const same = old.find(
      (i) =>
        i.productId === p.id &&
        (i.batchId ?? null) === batchId
    );

    if (same) {
      return old.map((i) =>
        i.rowId === same.rowId
          ? { ...i, quantity: Number(i.quantity) + 1 }
          : i
      );
    }

    return [
      ...old,
      {
        rowId: crypto.randomUUID(),
        productId: p.id,
        batchId,
        batchNumber: p.batchNumber ?? null,
        name: p.name,
        unit: p.unit.name,
        quantity: 1,
        rate: p.sellingPrice,
        discountType: 'AMOUNT',
        discount: '',
      },
    ];
  });

  const ready =
    items.length > 0 &&
    items.every(
      (i) => Number(i.quantity) > 0 && i.rate !== ''
    );

  const body = ready
    ? {
        ...clean({
          type,
          customerId: customer?.id,
          discountType,
          discount,
        }),
        items: items.map(
          ({ rowId, name, unit, batchNumber, ...i }) => clean(i)
        ),
      }
    : null;

  const current = JSON.stringify(body);
  const key = useDebounced(current);

  useEffect(() => {
    if (key === 'null') return undefined;

    let active = true;

    api.post('/owner/invoices/preview', JSON.parse(key))
      .then((r) =>
        active && setPreview({
          key,
          totals: r.data.totals,
          error: '',
        })
      )
      .catch((e) =>
        active && setPreview({
          key,
          totals: null,
          error: errorText(e),
        })
      );

    return () => {
      active = false;
    };
  }, [key]);

  const totals = preview.key === current
    ? preview.totals
    : null;

  const { save, busy, error } = useSave(async (asDraft) => {
    const { data } = await api.post('/owner/invoices', {
      ...body,
      ...clean({
        customerName,
        draftId: draft?.id,
      }),
      requestId: requestId.current,
      draft: asDraft,
      paymentMethod,
      received: asDraft ? 0 : received ?? totals.total,
    });

    onDone(data);
  });

  return (
    <Page
      title={draft ? 'Edit draft' : 'New bill'}
      action={
        <Button kind="plain" onClick={onBack}>
          Back
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (totals) save(false);
        }}
      >
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          <Choose
            label="Bill type"
            options={[
              ['GST', 'GST bill'],
              ['NON_GST', 'Non-GST bill'],
            ]}
            value={type}
            onChange={(e) => setType(e.target.value)}
          />

          <PartyPicker
            type="CUSTOMER"
            value={customer}
            onPick={setCustomer}
          />

          {!customer && (
            <Text
              label="Or name for a cash bill"
              maxLength={150}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          )}
        </div>

        <ProductPicker onPick={add} />

        <div className="my-5">
          <Panel>
            {!items.length ? (
              <Note>Add the first product.</Note>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Product / Batch</th>
                    <th>Quantity</th>
                    <th>Rate (₹)</th>
                    <th>Discount</th>
                    <th />
                  </tr>
                </thead>

                <tbody>
                  {items.map((i) => {
                    const on = (k) => ({
                      className: 'input min-w-24',
                      type: 'number',
                      min: 0,
                      value: i[k],
                      onChange: (e) =>
                        change(i.rowId, k, e.target.value),
                    });

                    return (
                      <tr key={i.rowId}>
                        <td className="font-semibold">
                          {i.name}

                          {i.batchId && (
                            <p className="text-xs font-normal text-soft">
                              Batch: {i.batchNumber || i.batchId}
                            </p>
                          )}
                        </td>

                        <td>
                          <input
                            aria-label={`Quantity in ${i.unit}`}
                            step="0.001"
                            required
                            {...on('quantity')}
                          />
                          {i.unit}
                        </td>

                        <td>
                          <input
                            aria-label="Rate"
                            step="0.01"
                            required
                            {...on('rate')}
                          />
                        </td>

                        <td>
                          <div className="flex gap-1">
                            <input
                              aria-label="Discount"
                              step="0.01"
                              {...on('discount')}
                            />

                            <select
                              aria-label="Discount type"
                              className="input min-w-16"
                              value={i.discountType}
                              onChange={(e) =>
                                change(
                                  i.rowId,
                                  'discountType',
                                  e.target.value
                                )
                              }
                            >
                              <option value="AMOUNT">₹</option>
                              <option value="PERCENT">%</option>
                            </select>
                          </div>
                        </td>

                        <td className="num">
                          <Button
                            kind="plain"
                            onClick={() =>
                              setItems((old) =>
                                old.filter((x) => x.rowId !== i.rowId)
                              )
                            }
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Text
            label="Discount on full bill"
            type="number"
            min="0"
            step="0.01"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />

          <Choose
            label="Discount type"
            options={[
              ['AMOUNT', '₹'],
              ['PERCENT', '%'],
            ]}
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
          />

          <Text
            label="Amount received (₹)"
            type="number"
            min="0"
            step="0.01"
            required
            value={received ?? totals?.total ?? ''}
            onChange={(e) => setReceived(e.target.value)}
          />

          <Choose
            label="Paid by"
            options={methods}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
          />
        </div>

        {totals && (
          <div className="mt-5">
            <p className="text-2xl">
              Total: <strong>{rupees(totals.total)}</strong>
            </p>

            <p className="text-soft">
              Discount {rupees(totals.discount)}
              {type === 'GST' &&
                `, GST included ${rupees(
                  Number(totals.cgst) +
                  Number(totals.sgst) +
                  Number(totals.igst)
                )}`}
            </p>
          </div>
        )}

        {preview.key === current && preview.error && (
          <p role="alert" className="mt-4 text-red-800">
            {preview.error}
          </p>
        )}

        <FormEnd
          busy={busy || !totals}
          error={error}
          label="Save final bill"
        />

        <Button
          kind="plain"
          className="mt-3 w-full"
          disabled={busy || !totals}
          onClick={() => save(true)}
        >
          Save as draft
        </Button>
      </form>
    </Page>
  );
}

export default function Billing() {
  const [form, setForm] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const toast = useToast();

  const { data, error, reload } = useLoad(
    query('/owner/invoices', {
      search: useDebounced(text.trim()),
      status,
      page,
    })
  );

  // Summary cards use the currently loaded invoice page.
  const billItems = data?.items ?? [];

  const billStats = {
    total: data?.total ?? 0,
    amount: billItems.reduce(
      (sum, bill) => sum + Number(bill.total || 0),
      0
    ),
    final: billItems.filter(
      (bill) => bill.status === 'FINAL'
    ).length,
    drafts: billItems.filter(
      (bill) => bill.status === 'DRAFT'
    ).length,
  };

  const attempt = async (work) => {
    try {
      await work();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const saved = (bill) => {
    setForm(null);
    reload();

    if (bill.status === 'DRAFT') {
      toast('Draft saved. Stock has not changed.');
    } else {
      setViewing(bill.id);
    }
  };

  if (form) {
    return (
      <NewBill
        draft={form.draft}
        onBack={() => setForm(null)}
        onDone={saved}
      />
    );
  }

  return (
    <Page
      title="Bills"
      action={
        <Button onClick={() => setForm({})}>
          <Plus size={20} /> New bill
        </Button>
      }
    >
      {/* BILL SUMMARY CARDS */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">
                Total bills
              </p>
              <h2 className="mt-2 text-2xl font-bold text-[#1f3d2e]">
                {billStats.total}
              </h2>
            </div>

            <div className="grid size-12 place-items-center rounded-xl bg-[#e8f1e9] text-[#286343]">
              <ReceiptText size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">
            Matching your current filters
          </p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">
                Billed amount
              </p>
              <h2 className="mt-2 text-2xl font-bold text-[#1f3d2e]">
                {rupees(billStats.amount)}
              </h2>
            </div>

            <div className="grid size-12 place-items-center rounded-xl bg-[#eaf0f6] text-[#426a91]">
              <IndianRupee size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">
            Current page only
          </p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">
                Final bills
              </p>
              <h2 className="mt-2 text-2xl font-bold text-[#286343]">
                {billStats.final}
              </h2>
            </div>

            <div className="grid size-12 place-items-center rounded-xl bg-[#e8f1e9] text-[#286343]">
              <CheckCircle2 size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">
            Finalised on this page
          </p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">
                Draft bills
              </p>
              <h2 className="mt-2 text-2xl font-bold text-[#a16d24]">
                {billStats.drafts}
              </h2>
            </div>

            <div className="grid size-12 place-items-center rounded-xl bg-[#f8efdc] text-[#a16d24]">
              <FileClock size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">
            Pending on this page
          </p>
        </div>

      </div>

      {/* SEARCH AND FILTERS */}
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px]">
        <input
          className="input"
          type="search"
          aria-label="Search"
          placeholder="Search bill number, name or phone"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPage(1);
          }}
        />

        <select
          className="input"
          aria-label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All bills</option>
          <option value="FINAL">Final</option>
          <option value="DRAFT">Draft</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <Panel>
        {!data?.items.length ? (
          <Note>{error || (data ? 'No bills found.' : 'Loading…')}</Note>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bill</th>
                  <th>Customer</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>

              <tbody>
                {data.items.map((b) => (
                  <tr key={b.id}>
                    <td>{showDate(b.date)}</td>
                    <td className="font-semibold">{b.number ?? 'Draft'}</td>
                    <td>{b.customerName}</td>
                    <td className="num">{rupees(b.total)}</td>
                    <td>
                      {{
                        FINAL: 'Final',
                        DRAFT: 'Draft',
                        CANCELLED: 'Cancelled',
                      }[b.status]}
                    </td>

                    <td className="num space-x-2">
                      {b.status === 'DRAFT' ? (
                        <>
                          <Button
                            onClick={() =>
                              attempt(async () =>
                                setForm({
                                  draft: (
                                    await api.get(`/owner/invoices/${b.id}`)
                                  ).data,
                                })
                              )
                            }
                          >
                            Continue
                          </Button>

                          <Button
                            kind="plain"
                            onClick={() =>
                              window.confirm('Delete this draft?') &&
                              attempt(async () => {
                                await api.delete(`/owner/invoices/${b.id}`);
                                reload();
                              })
                            }
                          >
                            Delete
                          </Button>
                        </>
                      ) : (
                        <Button
                          kind="plain"
                          onClick={() => setViewing(b.id)}
                        >
                          Open
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Pager
        page={page}
        total={data?.total ?? 0}
        onPage={setPage}
      />

      {viewing && (
        <BillView
          billId={viewing}
          onClose={() => setViewing(null)}
          onChange={reload}
        />
      )}
    </Page>
  );
}
