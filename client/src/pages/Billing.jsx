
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

const Line = ({ label, value, total = false }) => (
  <tr className={total ? 'font-bold' : ''}>
    <td>{label}</td>
    <td className="num">{rupees(value)}</td>
  </tr>
);

function BillPaper({ bill, states, print = false }) {
  const gst = bill.type === 'GST';
  const b = bill.business;
  const due = Number(bill.total) - Number(bill.received);
  const businessName = 'Swaad Ambarsar De';

  return (
    <div
      className={`bill ${print ? 'bill-print' : 'bill-preview'} mx-auto w-full max-w-[800px] bg-white p-5 text-[#26352d] sm:p-8`}
    >
      <style>{`
        .bill {
          font-family: Arial, Helvetica, sans-serif;
          font-size: 12px;
          line-height: 1.5;
          color: #26352d;
        }
        .bill .invoice-header {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding-bottom: 18px;
          border-bottom: 3px solid #245b40;
        }
        .bill .brand-name {
          font-size: 25px;
          font-weight: 800;
          letter-spacing: -0.5px;
          color: #245b40;
          line-height: 1.2;
        }
        .bill .invoice-title {
          display: inline-block;
          margin-top: 18px;
          padding: 7px 14px;
          border-radius: 4px;
          background: #eaf2ec;
          color: #245b40;
          font-size: 16px;
          font-weight: 700;
        }
        .bill .meta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
          margin: 18px 0;
        }
        .bill .info-box {
          border: 1px solid #dce4dd;
          border-radius: 5px;
          padding: 12px;
          min-width: 0;
        }
        .bill .info-label {
          margin-bottom: 6px;
          color: #6c786f;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .6px;
          text-transform: uppercase;
        }
        .bill table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 16px;
        }
        .bill th {
          background: #245b40;
          color: white;
          font-weight: 700;
          text-align: left;
          padding: 10px 8px;
          border: 1px solid #245b40;
        }
        .bill td {
          padding: 9px 8px;
          border: 1px solid #dce2dc;
          vertical-align: middle;
        }
        .bill tbody tr:nth-child(even) {
          background: #f7f9f7;
        }
        .bill .num {
          text-align: right;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .bill .summary-table {
          width: 320px;
          max-width: 100%;
          margin-left: auto;
          margin-top: 18px;
        }
        .bill .summary-table td {
          padding: 8px 10px;
        }
        .bill .summary-table .grand-total td {
          background: #eaf2ec;
          color: #245b40;
          font-size: 15px;
          font-weight: 800;
          border-top: 2px solid #245b40;
          border-bottom: 2px solid #245b40;
        }
        .bill .signature {
          margin-top: 55px;
          display: flex;
          justify-content: flex-end;
          page-break-inside: avoid;
        }
        .bill .signature-inner {
          width: 210px;
          text-align: center;
          border-top: 1px solid #9ca99f;
          padding-top: 9px;
        }
        .bill .footer {
          margin-top: 28px;
          padding-top: 12px;
          border-top: 1px solid #dce4dd;
          text-align: center;
          color: #718075;
          font-size: 10px;
        }
        .bill .cancelled {
          color: #a40000;
          border: 2px solid #a40000;
          padding: 5px 10px;
          font-weight: 800;
          display: inline-block;
          transform: rotate(-5deg);
        }
        @media print {
          .bill {
            max-width: none;
            width: 100%;
            padding: 8mm;
            font-size: 11px;
            color: #111;
          }
          .bill .invoice-header {
            border-bottom-color: #245b40;
          }
          .bill table {
            page-break-inside: auto;
          }
          .bill tr {
            page-break-inside: avoid;
          }
          .bill .info-box {
            page-break-inside: avoid;
          }
          .bill .signature {
            page-break-inside: avoid;
          }
          .bill th {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .bill .summary-table .grand-total td {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
        @media (max-width: 520px) {
          .bill .meta-grid {
            grid-template-columns: 1fr;
          }
          .bill .invoice-header {
            flex-direction: column;
          }
          .bill .summary-table {
            width: 100%;
          }
        }
      `}</style>

      <div className="invoice-header">
        <div>
          <h1 className="brand-name">{businessName}</h1>
          <p className="mt-2 text-sm font-medium">{b.address}</p>
          {b.phone && <p>Phone: {b.phone}</p>}
          {b.gstin && <p>GSTIN: {b.gstin}</p>}
        </div>

        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-wider text-[#718075]">
            Invoice
          </p>
          <p className="mt-1 text-lg font-bold">{bill.number}</p>
          <p className="mt-1">Date: {showDate(bill.date)}</p>
          {bill.status === 'CANCELLED' && (
            <p className="mt-3">
              <span className="cancelled">CANCELLED</span>
            </p>
          )}
        </div>
      </div>

      <div className="invoice-title">
        {gst ? 'Tax Invoice' : 'Bill of Supply'}
      </div>

      <div className="meta-grid">
        <div className="info-box">
          <p className="info-label">Billed to</p>
          <p className="text-sm font-bold">{bill.customerName}</p>
          {bill.customerPhone && <p>{bill.customerPhone}</p>}
          {bill.customerAddress && <p>{bill.customerAddress}</p>}
          {bill.customerGstin && <p>GSTIN: {bill.customerGstin}</p>}
        </div>

        <div className="info-box">
          <p className="info-label">Invoice details</p>
          <p><strong>Invoice number:</strong> {bill.number}</p>
          <p><strong>Invoice date:</strong> {showDate(bill.date)}</p>
          <p>
            <strong>Place of supply:</strong>{' '}
            {states?.[bill.stateCode]} ({bill.stateCode})
          </p>
          {gst && <p><strong>Reverse charge:</strong> No</p>}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Item description</th>
              {gst && <th>HSN</th>}
              <th className="num">Qty</th>
              <th className="num">Rate</th>
              <th className="num">Discount</th>
              {gst && (
                <>
                  <th className="num">Taxable</th>
                  <th className="num">GST</th>
                </>
              )}
              <th className="num">Amount</th>
            </tr>
          </thead>

          <tbody>
            {bill.items.map((i) => (
              <tr key={i.id}>
                <td>
                  <strong>{i.name}</strong>
                  {i.batch?.batchNumber && (
                    <small className="block text-[#718075]">
                      Batch: {i.batch.batchNumber}
                    </small>
                  )}
                </td>

                {gst && <td>{i.hsnCode || '-'}</td>}

                <td className="num">
                  {qty(i.quantity)} {i.unit}
                </td>

                <td className="num">{rupees(i.rate)}</td>
                <td className="num">{rupees(i.discount)}</td>

                {gst && (
                  <>
                    <td className="num">{rupees(i.taxable)}</td>
                    <td className="num">{Number(i.gstRate)}%</td>
                  </>
                )}

                <td className="num font-semibold">{rupees(i.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <table className="summary-table">
        <tbody>
          <Line label="Subtotal" value={bill.subtotal} />

          {Number(bill.discount) > 0 && (
            <Line label="Discount" value={bill.discount} />
          )}

          {gst && (
            <Line label="Taxable value" value={bill.taxable} />
          )}

          {gst && (
            Number(bill.igst) > 0 ? (
              <Line label="IGST" value={bill.igst} />
            ) : (
              <>
                <Line label="CGST" value={bill.cgst} />
                <Line label="SGST" value={bill.sgst} />
              </>
            )
          )}

          {Number(bill.roundOff) !== 0 && (
            <Line label="Round off" value={bill.roundOff} />
          )}

          <tr className="grand-total">
            <td>Total payable</td>
            <td className="num">{rupees(bill.total)}</td>
          </tr>

          <Line
            label={`Received (${methods.find(([k]) => k === bill.paymentMethod)?.[1] || bill.paymentMethod})`}
            value={bill.received}
          />

          {due > 0 && (
            <tr>
              <td><strong>Balance due</strong></td>
              <td className="num font-bold text-red-700">
                {rupees(due)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {gst && (
        <p className="mt-3 text-xs text-[#718075]">
          Applicable GST is included as shown above.
        </p>
      )}

      {bill.creditNotes.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 font-bold text-[#245b40]">
            Returns and credit notes
          </h3>

          {bill.creditNotes.map((n) => (
            <div
              key={n.id}
              className="mb-2 rounded border border-[#dce4dd] p-3"
            >
              <p>
                <strong>Credit note {n.number}</strong>
                {' '}— {showDate(n.date)}
              </p>

              <p>Amount: {rupees(n.amount)}</p>

              <p>
                {n.items.map((i) =>
                  `${i.name} × ${qty(i.quantity)}`
                ).join(', ')}
              </p>

              {n.reason && <p>Reason: {n.reason}</p>}
            </div>
          ))}
        </div>
      )}

      {b.note && (
        <div className="mt-5 rounded border border-[#dce4dd] bg-[#f7f9f7] p-3">
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#718075]">
            Note
          </p>
          <p>{b.note}</p>
        </div>
      )}

      <div className="signature">
        <div className="signature-inner">
          <p className="mb-12 font-bold">For {businessName}</p>
          <p className="font-semibold">Authorised signatory</p>
        </div>
      </div>

      <div className="footer">
        Thank you for shopping with {businessName}.
      </div>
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

export function BillView({ billId, onClose, onChange }) {
  const { data: bill, error, reload } = useLoad(`/owner/invoices/${billId}`);
  const states = useLoad('/owner/settings').data?.states;
  const [returning, setReturning] = useState(false);

  const share = () => {
    const phone = (bill.customerPhone ?? '').replace(/\D/g, '').slice(-10);

    const text = `Swaad Ambarsar De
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

      <div className="overflow-x-auto bill-preview-wrapper">
        <BillPaper bill={bill} states={states} />
      </div>

      <Print>
        <BillPaper bill={bill} states={states} print />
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
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">Total bills</p>
              <h2 className="mt-2 text-2xl font-bold text-[#1f3d2e]">{billStats.total}</h2>
            </div>
            <div className="grid size-12 place-items-center rounded-xl bg-[#e8f1e9] text-[#286343]">
              <ReceiptText size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">Matching your current filters</p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">Billed amount</p>
              <h2 className="mt-2 text-2xl font-bold text-[#1f3d2e]">{rupees(billStats.amount)}</h2>
            </div>
            <div className="grid size-12 place-items-center rounded-xl bg-[#eaf0f6] text-[#426a91]">
              <IndianRupee size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">Current page only</p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">Final bills</p>
              <h2 className="mt-2 text-2xl font-bold text-[#286343]">{billStats.final}</h2>
            </div>
            <div className="grid size-12 place-items-center rounded-xl bg-[#e8f1e9] text-[#286343]">
              <CheckCircle2 size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">Finalised on this page</p>
        </div>

        <div className="rounded-xl border border-[#e8e7df] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#777d76]">Draft bills</p>
              <h2 className="mt-2 text-2xl font-bold text-[#a16d24]">{billStats.drafts}</h2>
            </div>
            <div className="grid size-12 place-items-center rounded-xl bg-[#f8efdc] text-[#a16d24]">
              <FileClock size={23} />
            </div>
          </div>
          <p className="mt-3 text-xs text-[#777d76]">Pending on this page</p>
        </div>
      </div>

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
