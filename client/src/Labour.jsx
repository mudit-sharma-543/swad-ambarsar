
import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  CircleCheck,
  LogOut,
  PackagePlus,
  Plus,
  ScanBarcode,
  Search,
  Printer,
} from 'lucide-react';

import { api, errorText, getSession, logout, qty, rupees, showDate } from './api';
import { Button, Field } from './ui';

export function Camera({ onCode }) {
  const video = useRef(null);
  const handler = useRef(onCode);
  handler.current = onCode;

  const [problem, setProblem] = useState('');

  useEffect(() => {
    let closed = false;
    let controls;

    new BrowserMultiFormatReader()
      .decodeFromConstraints(
        { video: { facingMode: 'environment' } },
        video.current,
        (result, _error, currentControls) => {
          if (!result || closed) return;

          closed = true;
          currentControls.stop();
          handler.current(result.getText());
        }
      )
      .then((currentControls) => {
        controls = currentControls;
        if (closed) currentControls.stop();
      })
      .catch(() => {
        if (!closed) {
          setProblem(
            'Camera did not open. Allow camera access or type the barcode manually.'
          );
        }
      });

    return () => {
      closed = true;
      controls?.stop();
    };
  }, []);

  if (problem) {
    return (
      <p className="rounded-md bg-amber-50 p-4 text-amber-950">
        {problem}
      </p>
    );
  }

  return (
    <video
      ref={video}
      muted
      playsInline
      className="aspect-square w-full rounded-lg bg-black object-cover"
    />
  );
}

function Choice({ active, onClick, icon: Icon, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-lg border-2 text-lg font-bold ${
        active
          ? 'border-forest bg-forest text-white'
          : 'border-line bg-white'
      }`}
    >
      <Icon />
      {children}
    </button>
  );
}

const emptyBatch = {
  quantity: '',
  batchNumber: '',
  purchasePrice: '',
  mfgDate: '',
  expiryDate: '',
};

const emptyProduct = {
  name: '',
  sku: '',
  description: '',
  hsnCode: '',
  categoryId: '',
  unitId: '',
  purchasePrice: '',
  sellingPrice: '',
  gstRate: '0',
  minStock: '0',
  tracksExpiry: true,
};

const emptyBill = {
  type: 'NON_GST',
  customerName: '',
  discountType: 'AMOUNT',
  discount: '0',
  paymentMethod: 'CASH',
};

function cleanObject(values) {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) => value !== '' && value !== null && value !== undefined
    )
  );
}

function money(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function BatchFields({
  batch,
  updateBatch,
  tracksExpiry = true,
  unitName = 'units',
}) {
  return (
    <div className="space-y-4">
      <Field label={`Quantity (${unitName})`}>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          min="0.001"
          step="any"
          required
          value={batch.quantity}
          onChange={(event) =>
            updateBatch('quantity', event.target.value)
          }
        />
      </Field>

      <Field label="Batch number (optional)">
        <input
          className="input"
          value={batch.batchNumber}
          onChange={(event) =>
            updateBatch('batchNumber', event.target.value)
          }
        />
      </Field>

      <Field label="Purchase price per unit (₹)">
        <input
          className="input"
          type="number"
          min="0"
          step="0.01"
          required
          value={batch.purchasePrice}
          onChange={(event) =>
            updateBatch('purchasePrice', event.target.value)
          }
        />
      </Field>

      <Field label="Manufacturing date (optional)">
        <input
          className="input"
          type="date"
          value={batch.mfgDate}
          onChange={(event) =>
            updateBatch('mfgDate', event.target.value)
          }
        />
      </Field>

      {tracksExpiry && (
        <Field label="Expiry date">
          <input
            className="input"
            type="date"
            required
            value={batch.expiryDate}
            onChange={(event) =>
              updateBatch('expiryDate', event.target.value)
            }
          />
        </Field>
      )}
    </div>
  );
}

function InvoicePrint({ invoice }) {
  if (!invoice) return null;

  return (
    <div className="invoice-print hidden">
      <StaffBillPaper bill={invoice} />
    </div>
  );
}

function StaffBillPaper({ bill }) {
  const gst = bill.type === 'GST';
  const b = bill.business;
  const due = Number(bill.total) - Number(bill.received);
  const businessName = 'Swaad Ambarsar De';
  const methods = [['CASH', 'Cash'], ['UPI', 'UPI'], ['CARD', 'Card'], ['BANK', 'Bank transfer'], ['COD', 'COD']];
  const Line = ({ label, value }) => (
    <tr><td>{label}</td><td className="num">{rupees(value)}</td></tr>
  );

  return (
    <div
      className="bill bill-print mx-auto w-full max-w-[800px] bg-white p-5 text-[#26352d] sm:p-8"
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
            {bill.stateCode || '—'}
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

      {(bill.creditNotes ?? []).length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 font-bold text-[#245b40]">
            Returns and credit notes
          </h3>

          {(bill.creditNotes ?? []).map((n) => (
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
export default function Labour() {
  const [step, setStep] = useState('home');

  // Batch scanning
  const [product, setProduct] = useState(null);
  const [type, setType] = useState('');
  const [amount, setAmount] = useState('');
  const [code, setCode] = useState('');
  const [scanKey, setScanKey] = useState(0);

  // Product search
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // New product metadata
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);

  // Forms
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [batch, setBatch] = useState(emptyBatch);

  // A bill is built only from batches scanned in the Stock OUT flow.
  const [addingToBill, setAddingToBill] = useState(false);
  const [billItems, setBillItems] = useState([]);
  const [billForm, setBillForm] = useState(emptyBill);
  const [billPreview, setBillPreview] = useState(null);
  const [received, setReceived] = useState('');
  const [generatedInvoice, setGeneratedInvoice] = useState(null);

  // General state
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(null);
  const [busy, setBusy] = useState(false);

  const requestId = useRef('');

  const goHome = () => {
    setStep('home');
    setProduct(null);
    setSelectedProduct(null);
    setType('');
    setAmount('');
    setCode('');
    setSearch('');
    setProducts([]);
    setBatch(emptyBatch);
    setMessage('');
    setSuccess(null);
    setAddingToBill(false);
    setBillItems([]);
    setBillPreview(null);
    setReceived('');
    requestId.current = '';
    setScanKey((key) => key + 1);
  };

  const startScan = () => {
    setAddingToBill(false);
    setMessage('');
    setSuccess(null);
    setProduct(null);
    setType('');
    setAmount('');
    setCode('');
    setStep('scan');
    setScanKey((key) => key + 1);
  };

  const updateBatch = (key, value) => {
    setBatch((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const updateNewProduct = (key, value) => {
    setNewProduct((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const updateBillForm = (key, value) => {
    setBillForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const resetBilling = () => {
    setBillItems([]);
    setBillForm(emptyBill);
    setBillPreview(null);
    setReceived('');
    setGeneratedInvoice(null);
    setAddingToBill(false);
    requestId.current = '';
    setMessage('');
  };

  // Load categories and units for the new-product form.
  const loadMeta = async () => {
    try {
      const { data } = await api.get('/staff/meta');
      setCategories(data.categories ?? []);
      setUnits(data.units ?? []);
    } catch (error) {
      setMessage(errorText(error));
    }
  };

  useEffect(() => {
    if (step === 'new-product') {
      loadMeta();
    }
  }, [step]);

  // ---------- SCAN EXISTING BATCH ----------

  const find = async (barcode) => {
    const scannedCode = barcode.trim();

    if (!scannedCode || busy) return;

    setBusy(true);
    setMessage('');

    try {
      const { data } = await api.get(
        `/scan/${encodeURIComponent(scannedCode)}`
      );

      if (!data.batchId) {
        throw new Error(
          'This barcode does not identify a batch. Please scan a batch barcode.'
        );
      }

      requestId.current = crypto.randomUUID();

      setProduct(data);
      setType(addingToBill ? 'STOCK_OUT' : '');
      setAmount('1');
      setCode('');
      setStep('scan-entry');
    } catch (error) {
      setMessage(
        error.response?.data?.message ??
          error.message ??
          errorText(error)
      );
      setCode('');
      setScanKey((key) => key + 1);
    } finally {
      setBusy(false);
    }
  };

  const confirmScannedStock = async (event) => {
    event.preventDefault();

    if (busy || !product || !type || !amount) return;

    const quantity = Number(amount);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setMessage('Please enter a valid quantity.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { data } = await api.post('/stock', {
        requestId: requestId.current,
        productId: product.id,
        batchId: product.batchId,
        type,
        quantity: amount,
      });

      setSuccess({
        title: product.name,
        message: data.alreadySaved
          ? 'This entry was already saved. Check the stock before entering it again.'
          : `${amount} ${product.unit} ${
              type === 'STOCK_IN'
                ? 'added to the scanned batch.'
                : 'removed from the scanned batch.'
            }`,
        batch: null,
      });

      setStep('done');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  // ---------- SEARCH EXISTING PRODUCT ----------

  const searchProducts = async (event) => {
    event?.preventDefault();

    if (busy) return;

    setBusy(true);
    setMessage('');

    try {
      const { data } = await api.get('/staff/products', {
        params: { search: search.trim() },
      });

      setProducts(data ?? []);

      if (!data?.length) {
        setMessage('No matching active products found.');
      }
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const chooseExistingProduct = (item) => {
    setSelectedProduct(item);
    setBatch({
      ...emptyBatch,
      purchasePrice: String(item.purchasePrice ?? ''),
    });
    setMessage('');
    setStep('new-batch');
  };

  // ---------- ADD NEW BATCH TO EXISTING PRODUCT ----------

  const submitNewBatch = async (event) => {
    event.preventDefault();

    if (busy || !selectedProduct) return;

    const quantity = Number(batch.quantity);
    const purchasePrice = Number(batch.purchasePrice);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setMessage('Enter a valid batch quantity.');
      return;
    }

    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      setMessage('Enter a valid purchase price.');
      return;
    }

    if (selectedProduct.tracksExpiry && !batch.expiryDate) {
      setMessage('Expiry date is required for this product.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const payload = {
        requestId: crypto.randomUUID(),
        batch: cleanObject({
          quantity,
          batchNumber: batch.batchNumber.trim(),
          purchasePrice,
          mfgDate: batch.mfgDate,
          expiryDate: batch.expiryDate,
        }),
      };

      const { data } = await api.post(
        `/staff/products/${selectedProduct.id}/batches`,
        payload
      );

      setSuccess({
        title: selectedProduct.name,
        message: data.alreadySaved
          ? 'This batch entry was already saved.'
          : 'New batch created successfully.',
        batch: data.batch,
      });

      setStep('done');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  // ---------- CREATE NEW PRODUCT ----------

  const openNewProduct = () => {
    setNewProduct(emptyProduct);
    setBatch(emptyBatch);
    setMessage('');
    setStep('new-product');
  };

  const submitNewProduct = async (event) => {
    event.preventDefault();

    if (busy) return;

    const quantity = Number(batch.quantity);
    const batchPurchasePrice = Number(batch.purchasePrice);

    if (!newProduct.name.trim()) {
      setMessage('Enter the product name.');
      return;
    }

    if (!newProduct.categoryId || !newProduct.unitId) {
      setMessage('Select a category and unit.');
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setMessage('Enter a valid initial stock quantity.');
      return;
    }

    if (
      !Number.isFinite(batchPurchasePrice) ||
      batchPurchasePrice < 0
    ) {
      setMessage('Enter a valid batch purchase price.');
      return;
    }

    if (newProduct.tracksExpiry && !batch.expiryDate) {
      setMessage('Expiry date is required for this product.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const productPayload = cleanObject({
        name: newProduct.name.trim(),
        sku: newProduct.sku.trim(),
        description: newProduct.description.trim(),
        hsnCode: newProduct.hsnCode.trim(),
        categoryId: Number(newProduct.categoryId),
        unitId: Number(newProduct.unitId),
        purchasePrice: Number(newProduct.purchasePrice || 0),
        sellingPrice: Number(newProduct.sellingPrice || 0),
        gstRate: Number(newProduct.gstRate || 0),
        minStock: Number(newProduct.minStock || 0),
        tracksExpiry: newProduct.tracksExpiry,
      });

      const batchPayload = cleanObject({
        quantity,
        batchNumber: batch.batchNumber.trim(),
        purchasePrice: batchPurchasePrice,
        mfgDate: batch.mfgDate,
        expiryDate: batch.expiryDate,
      });

      const { data } = await api.post('/staff/products', {
        requestId: crypto.randomUUID(),
        product: productPayload,
        batch: batchPayload,
      });

      setSuccess({
        title: data.product?.name ?? newProduct.name,
        message: 'Product and initial batch created successfully.',
        batch: data.batch,
      });

      setStep('done');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  // ---------- SCAN-DRIVEN STAFF BILLING ----------

  const addScannedBatchToBill = () => {
    if (!product) return;

    const quantity = Number(amount);
    const available = Number(product.availableQuantity);
    const rate = Number(product.sellingPrice ?? 0);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setMessage('Enter a valid quantity.');
      return;
    }

    if (quantity > available) {
      setMessage(
        `Only ${qty(available)} ${product.unit} are available in this batch.`
      );
      return;
    }

    if (!Number.isFinite(rate) || rate < 0) {
      setMessage('The product selling price is invalid.');
      return;
    }

    const line = {
      productId: product.id,
      batchId: product.batchId,
      batchNumber: product.batchNumber,
      barcode: product.barcode,
      name: product.name,
      unit: product.unit,
      quantity,
      availableQuantity: available,
      rate,
      gstRate: Number(product.gstRate ?? 0),
      hsnCode: product.hsnCode ?? '',
      discountType: 'AMOUNT',
      discount: 0,
    };

    setBillItems((current) => [...current, line]);
    setBillPreview(null);
    setReceived('');
    setProduct(null);
    setAmount('');
    setType('');
    setAddingToBill(false);
    setMessage('');
    setStep('billing');
  };

  const scanMoreForBill = () => {
    setMessage('');
    setSuccess(null);
    setProduct(null);
    setType('');
    setAmount('');
    setCode('');
    setAddingToBill(true);
    setStep('scan');
    setScanKey((key) => key + 1);
  };

  const removeBillItem = (index) => {
    setBillItems((current) =>
      current.filter((_, i) => i !== index)
    );
    setBillPreview(null);
    setReceived('');
  };

  const getBillPayload = () => ({
    type: billForm.type,
    customerName: billForm.customerName.trim(),
    discountType: billForm.discountType,
    discount: Number(billForm.discount || 0),
    items: billItems.map((item) => ({
      productId: item.productId,
      batchId: item.batchId,
      quantity: item.quantity,
      rate: item.rate,
      discountType: item.discountType,
      discount: item.discount,
    })),
  });

  const previewBill = async () => {
    if (!billItems.length) {
      setMessage('Scan at least one batch before previewing the bill.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { data } = await api.post(
        '/staff/invoices/preview',
        getBillPayload()
      );

      setBillPreview(data);
      setReceived(String(data.totals.total));
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const generateBill = async () => {
    if (!billPreview) {
      setMessage('Preview the bill before generating it.');
      return;
    }

    const payment = Number(received);

    if (
      !Number.isFinite(payment) ||
      payment < 0 ||
      Math.abs(payment - Number(billPreview.totals.total)) > 0.001
    ) {
      setMessage(
        'For a cash customer, the full bill amount must be received.'
      );
      return;
    }

    setBusy(true);
    setMessage('');

    // Keep the same id if the request is retried after a network failure.
    if (!requestId.current) {
      requestId.current = crypto.randomUUID();
    }

    try {
      const { data } = await api.post('/staff/invoices', {
        ...getBillPayload(),
        requestId: requestId.current,
        received: payment,
        paymentMethod: billForm.paymentMethod,
      });

      setGeneratedInvoice(data);
      setStep('invoice-done');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const printInvoice = () => {
    window.print();
  };

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          .invoice-print,
          .invoice-print * {
            visibility: visible !important;
          }

          .invoice-print {
            display: block !important;
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            color: #000;
            background: #fff;
          }

          .invoice-paper {
            width: 100%;
            padding: 20px;
          }

          @page {
            size: A4;
            margin: 12mm;
          }
        }
      `}</style>

      <header className="flex items-center justify-between bg-forest px-4 py-3 text-white">
        <div>
          <p className="font-bold">Swad Ambarsar</p>
          <p className="text-sm">{getSession()?.name}</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="flex min-h-11 items-center gap-2"
        >
          <LogOut size={20} />
          Log out
        </button>
      </header>

      <main className="space-y-4 p-4">
        {message && step !== 'done' && step !== 'invoice-done' && (
          <p
            role="alert"
            className="rounded-md bg-red-50 p-4 font-medium text-red-900"
          >
            {message}
          </p>
        )}

        {/* HOME */}

        {step === 'home' && (
          <>
            <div>
              <h1 className="text-2xl font-bold">Staff dashboard</h1>
              <p className="mt-1 text-sm text-soft">
                Choose an inventory or billing task.
              </p>
            </div>

            <div className="grid gap-3">
              <button
                type="button"
                onClick={startScan}
                className="flex min-h-24 items-center gap-4 rounded-lg border border-line bg-white p-4 text-left"
              >
                <ScanBarcode size={32} />
                <div>
                  <p className="font-bold">Scan batch barcode</p>
                  <p className="text-sm text-soft">
                    Stock In or Stock Out of an existing batch.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setProducts([]);
                  setMessage('');
                  setStep('search-product');
                }}
                className="flex min-h-24 items-center gap-4 rounded-lg border border-line bg-white p-4 text-left"
              >
                <PackagePlus size={32} />
                <div>
                  <p className="font-bold">Add a new batch</p>
                  <p className="text-sm text-soft">
                    Search for an existing product.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={openNewProduct}
                className="flex min-h-24 items-center gap-4 rounded-lg border border-line bg-white p-4 text-left"
              >
                <Plus size={32} />
                <div>
                  <p className="font-bold">Create new product</p>
                  <p className="text-sm text-soft">
                    Create a product and its first batch.
                  </p>
                </div>
              </button>
            </div>
          </>
        )}

        {/* BILLING: every line comes from a scanned batch */}

        {step === 'billing' && (
          <>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={goHome}
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <ArrowLeft size={18} />
                Staff home
              </button>
              <span className="text-sm font-semibold">
                {billItems.length} scanned batch{billItems.length === 1 ? '' : 'es'}
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-bold">Create Bill</h1>
              <p className="mt-1 text-sm text-soft">
                Each bill item is linked to the exact batch barcode scanned.
              </p>
            </div>

            <div className="rounded-lg border border-line bg-white p-4">
              <h2 className="font-bold">Scanned bill items</h2>

              {billItems.length === 0 ? (
                <p className="py-5 text-sm text-soft">
                  No batches added. Scan a batch to begin.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {billItems.map((item, index) => (
                    <div
                      key={`${item.batchId}-${index}`}
                      className="flex items-start justify-between gap-3 border-b border-line pb-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-xs text-soft">
                          Batch: {item.batchNumber || '—'}
                        </p>
                        <p className="text-xs text-soft break-all">
                          Barcode: {item.barcode}
                        </p>
                        <p className="mt-1 text-sm">
                          {qty(item.quantity)} {item.unit} × ₹{money(item.rate)}
                        </p>
                        <p className="font-semibold">
                          ₹{money(item.quantity * item.rate)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeBillItem(index)}
                        className="rounded-md p-2 text-red-700"
                        aria-label={`Remove ${item.name}, batch ${item.batchNumber || item.batchId}`}
                      >
                        <span className="text-sm font-semibold">Remove</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="button"
              onClick={scanMoreForBill}
              disabled={busy}
              className="min-h-14 w-full"
            >
              <ScanBarcode size={18} />
              Scan another batch
            </Button>

            <div className="rounded-lg border border-line bg-white p-4 space-y-3">
              <h2 className="font-bold">Bill settings</h2>

              <Field label="Invoice type">
                <select
                  className="input"
                  value={billForm.type}
                  onChange={(event) => {
                    updateBillForm('type', event.target.value);
                    setBillPreview(null);
                    setReceived('');
                  }}
                >
                  <option value="NON_GST">Non-GST Bill</option>
                  <option value="GST">GST Invoice</option>
                </select>
              </Field>

              <Field label="Customer name (optional)">
                <input
                  className="input"
                  type="text"
                  maxLength={150}
                  placeholder="Enter customer name"
                  value={billForm.customerName}
                  onChange={(event) => {
                    updateBillForm('customerName', event.target.value);
                    setBillPreview(null);
                    setReceived('');
                  }}
                />
              </Field>

              <Field label="Bill discount type">
                <select
                  className="input"
                  value={billForm.discountType}
                  onChange={(event) => {
                    updateBillForm('discountType', event.target.value);
                    setBillPreview(null);
                    setReceived('');
                  }}
                >
                  <option value="AMOUNT">Fixed amount (₹)</option>
                  <option value="PERCENT">Percentage (%)</option>
                </select>
              </Field>

              <Field label="Bill discount">
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={billForm.discount}
                  onChange={(event) => {
                    updateBillForm('discount', event.target.value);
                    setBillPreview(null);
                    setReceived('');
                  }}
                />
              </Field>
            </div>

            <Button
              type="button"
              onClick={previewBill}
              disabled={busy || !billItems.length}
              className="min-h-14 w-full text-lg"
            >
              {busy ? 'Calculating…' : 'Preview bill'}
            </Button>

            {billPreview && (
              <div className="space-y-4 rounded-lg border border-line bg-white p-4">
                <h2 className="text-lg font-bold">Bill preview</h2>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <strong>₹{money(billPreview.totals.subtotal)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <strong>₹{money(billPreview.totals.discount)}</strong>
                  </div>
                  {Number(billPreview.totals.cgst) > 0 && (
                    <div className="flex justify-between">
                      <span>CGST</span>
                      <strong>₹{money(billPreview.totals.cgst)}</strong>
                    </div>
                  )}
                  {Number(billPreview.totals.sgst) > 0 && (
                    <div className="flex justify-between">
                      <span>SGST</span>
                      <strong>₹{money(billPreview.totals.sgst)}</strong>
                    </div>
                  )}
                  {Number(billPreview.totals.igst) > 0 && (
                    <div className="flex justify-between">
                      <span>IGST</span>
                      <strong>₹{money(billPreview.totals.igst)}</strong>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-3 text-xl">
                    <strong>Total</strong>
                    <strong>₹{money(billPreview.totals.total)}</strong>
                  </div>
                </div>

                <Field label="Amount received (₹)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={received}
                    onChange={(event) => setReceived(event.target.value)}
                  />
                </Field>

                <Field label="Payment method">
                  <select
                    className="input"
                    value={billForm.paymentMethod}
                    onChange={(event) =>
                      updateBillForm('paymentMethod', event.target.value)
                    }
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card</option>
                    <option value="BANK">Bank transfer</option>
                    <option value="COD">COD</option>
                  </select>
                </Field>

                <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
                  Stock will be deducted from the selected batches only after
                  the final invoice is successfully created.
                </p>

                <Button
                  type="button"
                  onClick={generateBill}
                  disabled={busy}
                  className="min-h-14 w-full text-lg"
                >
                  {busy ? 'Generating invoice…' : 'Generate final invoice'}
                </Button>
              </div>
            )}
          </>
        )}

        {/* GENERATED INVOICE */}

        {step === 'invoice-done' && generatedInvoice && (
          <>
            <div className="py-5 text-center">
              <CircleCheck
                size={64}
                className="mx-auto text-leaf"
              />
              <h1 className="mt-3 text-2xl font-bold">
                Invoice generated
              </h1>
              <p className="mt-1 text-soft">
                Invoice {generatedInvoice.number || generatedInvoice.id}
              </p>
              <p className="mt-2 text-2xl font-bold">
                ₹{money(generatedInvoice.total)}
              </p>
            </div>

            <div className="rounded-lg border border-line bg-white p-4">
              <h2 className="font-bold">Invoice details</h2>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Invoice number</span>
                  <strong>
                    {generatedInvoice.number || generatedInvoice.id}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Items</span>
                  <strong>{generatedInvoice.items?.length ?? 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Payment method</span>
                  <strong>{generatedInvoice.paymentMethod}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Amount received</span>
                  <strong>₹{money(generatedInvoice.received)}</strong>
                </div>
              </div>
            </div>

            <InvoicePrint invoice={generatedInvoice} />

            <Button
              type="button"
              onClick={printInvoice}
              className="min-h-14 w-full text-lg"
            >
              <Printer size={19} />
              Print invoice
            </Button>

            <Button
              type="button"
              onClick={() => {
                resetBilling();
                startScan();
              }}
              className="min-h-14 w-full"
            >
              <ScanBarcode size={18} />
              Start another bill by scanning
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={goHome}
              className="min-h-12 w-full"
            >
              Back to staff home
            </Button>

            <InvoicePrint invoice={generatedInvoice} />
          </>
        )}

        {/* SCAN */}

        {step === 'scan' && (
          <>
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <ArrowLeft size={18} />
              Back
            </button>

            <div>
              <h1 className="text-2xl font-bold">Scan batch barcode</h1>
              <p className="mt-1 text-sm text-soft">
                Scan the barcode printed on the individual batch label.
              </p>
            </div>

            <Camera key={scanKey} onCode={find} />

            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (code.trim() && !busy) find(code);
              }}
            >
              <Field label="Or enter batch barcode manually">
                <input
                  className="input text-lg"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  autoComplete="off"
                />
              </Field>

              <Button
                type="submit"
                disabled={busy || !code.trim()}
                className="w-full"
              >
                {busy ? 'Finding batch…' : 'Find batch'}
              </Button>
            </form>
          </>
        )}

        {/* SCANNED BATCH ENTRY */}

        {step === 'scan-entry' && product && (
          <>
            <button
              type="button"
              onClick={() => {
                if (addingToBill) {
                  setStep('billing');
                  setAddingToBill(false);
                } else {
                  startScan();
                }
              }}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <ArrowLeft size={18} />
              {addingToBill ? 'Back to bill' : 'Back to scan'}
            </button>

            <div>
              <p className="text-soft">{product.category}</p>
              <h1 className="text-2xl font-bold">{product.name}</h1>

              <div className="mt-3 rounded-md border border-line bg-paper p-3">
                <div className="flex items-center gap-2 font-semibold">
                  <ScanBarcode size={19} />
                  Scanned batch
                </div>
                <p className="mt-2 text-sm">
                  Batch: {product.batchNumber || '—'}
                </p>
                <p className="break-all text-sm text-soft">
                  Barcode: {product.barcode}
                </p>
              </div>

              <p className="mt-3 text-lg">
                Available in this batch:{' '}
                <strong>
                  {qty(product.availableQuantity)} {product.unit}
                </strong>
              </p>
            </div>

            {addingToBill ? (
              <div className="rounded-lg border border-line bg-white p-4 space-y-4">
                <p className="font-semibold">
                  Add this scanned batch to the current bill.
                </p>
                <p className="text-sm text-soft">
                  Selling rate: ₹{money(product.sellingPrice)}
                </p>
                <Field label={`Quantity (${product.unit})`}>
                  <input
                    className="input min-h-14 text-2xl font-bold"
                    inputMode="decimal"
                    min="0.001"
                    max={Number(product.availableQuantity)}
                    step="any"
                    type="number"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                </Field>
                <Button
                  type="button"
                  onClick={addScannedBatchToBill}
                  disabled={
                    busy ||
                    !amount ||
                    Number(amount) <= 0 ||
                    Number(amount) > Number(product.availableQuantity)
                  }
                  className="min-h-14 w-full text-lg"
                >
                  <Plus size={18} />
                  Add batch to bill
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Choice
                    active={type === 'STOCK_IN'}
                    onClick={() => {
                      setType('STOCK_IN');
                      setAmount('');
                    }}
                    icon={ArrowDownToLine}
                  >
                    Stock In
                  </Choice>
                  <Choice
                    active={type === 'STOCK_OUT'}
                    onClick={() => {
                      setType('STOCK_OUT');
                      setAmount('1');
                    }}
                    icon={ArrowUpFromLine}
                  >
                    Stock Out
                  </Choice>
                </div>

                {type === 'STOCK_IN' && (
                  <form
                    onSubmit={confirmScannedStock}
                    className="space-y-4"
                  >
                    <p className="rounded-md bg-blue-50 p-3 text-blue-950">
                      The quantity will be added to this existing batch.
                      Its barcode and batch details will remain unchanged.
                    </p>
                    <Field label={`Quantity (${product.unit})`}>
                      <input
                        className="input min-h-14 text-2xl font-bold"
                        inputMode="decimal"
                        required
                        min="0.001"
                        step="any"
                        type="number"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                      />
                    </Field>
                    <Button
                      type="submit"
                      disabled={!amount || Number(amount) <= 0 || busy}
                      className="min-h-14 w-full text-lg"
                    >
                      {busy ? 'Saving…' : 'Confirm Stock IN'}
                    </Button>
                  </form>
                )}

                {type === 'STOCK_OUT' && (
                  <div className="space-y-4 rounded-lg border border-line bg-white p-4">
                    <Field label={`Quantity (${product.unit})`}>
                      <input
                        className="input min-h-14 text-2xl font-bold"
                        inputMode="decimal"
                        required
                        min="0.001"
                        max={Number(product.availableQuantity)}
                        step="any"
                        type="number"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                      />
                    </Field>

                    <p className="text-sm text-soft">
                      Choose whether this stock removal should be recorded
                      as an invoice or as a manual stock adjustment.
                    </p>

                    <Button
                      type="button"
                      onClick={addScannedBatchToBill}
                      disabled={
                        busy ||
                        !amount ||
                        Number(amount) <= 0 ||
                        Number(amount) > Number(product.availableQuantity)
                      }
                      className="min-h-14 w-full text-lg"
                    >
                      <Plus size={18} />
                      Create Bill
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      onClick={confirmScannedStock}
                      disabled={
                        busy ||
                        !amount ||
                        Number(amount) <= 0 ||
                        Number(amount) > Number(product.availableQuantity)
                      }
                      className="min-h-12 w-full"
                    >
                      {busy ? 'Saving…' : 'Stock OUT only'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* SEARCH EXISTING PRODUCT */}

        {step === 'search-product' && (
          <>
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <ArrowLeft size={18} />
              Back
            </button>

            <div>
              <h1 className="text-2xl font-bold">Select product</h1>
              <p className="mt-1 text-sm text-soft">
                Search for the product whose new batch you want to add.
              </p>
            </div>

            <form onSubmit={searchProducts} className="space-y-3">
              <Field label="Product name or SKU">
                <input
                  className="input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products..."
                />
              </Field>

              <Button
                type="submit"
                disabled={busy}
                className="w-full"
              >
                <Search size={17} />
                {busy ? 'Searching…' : 'Search products'}
              </Button>
            </form>

            <div className="space-y-2">
              {products.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => chooseExistingProduct(item)}
                  className="w-full rounded-lg border border-line bg-white p-4 text-left"
                >
                  <p className="font-bold">{item.name}</p>
                  <p className="text-sm text-soft">
                    {item.category?.name} · {item.unit?.name}
                  </p>
                  <p className="mt-1 text-xs text-soft">
                    SKU: {item.sku || '—'}
                  </p>
                </button>
              ))}
            </div>
          </>
        )}

        {/* ADD NEW BATCH */}

        {step === 'new-batch' && selectedProduct && (
          <>
            <button
              type="button"
              onClick={() => setStep('search-product')}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <ArrowLeft size={18} />
              Back to products
            </button>

            <div>
              <p className="text-sm text-soft">Add batch to</p>
              <h1 className="text-2xl font-bold">
                {selectedProduct.name}
              </h1>
              <p className="text-sm text-soft">
                {selectedProduct.category?.name} ·{' '}
                {selectedProduct.unit?.name}
              </p>
            </div>

            <form onSubmit={submitNewBatch} className="space-y-4">
              <BatchFields
                batch={batch}
                updateBatch={updateBatch}
                tracksExpiry={selectedProduct.tracksExpiry}
                unitName={selectedProduct.unit?.name}
              />

              <Button
                type="submit"
                disabled={busy}
                className="min-h-14 w-full"
              >
                {busy ? 'Creating batch…' : 'Create new batch'}
              </Button>
            </form>
          </>
        )}

        {/* NEW PRODUCT */}

        {step === 'new-product' && (
          <>
            <button
              type="button"
              onClick={goHome}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <ArrowLeft size={18} />
              Back
            </button>

            <div>
              <h1 className="text-2xl font-bold">Create new product</h1>
              <p className="mt-1 text-sm text-soft">
                Enter product details and its initial batch.
              </p>
            </div>

            <form onSubmit={submitNewProduct} className="space-y-5">
              <div className="space-y-4">
                <h2 className="font-bold">Product details</h2>

                <Field label="Product name">
                  <input
                    className="input"
                    required
                    maxLength={150}
                    value={newProduct.name}
                    onChange={(event) =>
                      updateNewProduct('name', event.target.value)
                    }
                  />
                </Field>

                <Field label="Category">
                  <select
                    className="input"
                    required
                    value={newProduct.categoryId}
                    onChange={(event) =>
                      updateNewProduct('categoryId', event.target.value)
                    }
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Unit">
                  <select
                    className="input"
                    required
                    value={newProduct.unitId}
                    onChange={(event) =>
                      updateNewProduct('unitId', event.target.value)
                    }
                  >
                    <option value="">Select unit</option>
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="SKU (optional)">
                  <input
                    className="input"
                    maxLength={40}
                    value={newProduct.sku}
                    onChange={(event) =>
                      updateNewProduct('sku', event.target.value)
                    }
                  />
                </Field>

                <Field label="HSN code (optional)">
                  <input
                    className="input"
                    maxLength={8}
                    value={newProduct.hsnCode}
                    onChange={(event) =>
                      updateNewProduct('hsnCode', event.target.value)
                    }
                  />
                </Field>

                <Field label="Description (optional)">
                  <textarea
                    className="input"
                    rows={3}
                    maxLength={500}
                    value={newProduct.description}
                    onChange={(event) =>
                      updateNewProduct('description', event.target.value)
                    }
                  />
                </Field>

                <Field label="Default purchase price (₹)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={newProduct.purchasePrice}
                    onChange={(event) =>
                      updateNewProduct('purchasePrice', event.target.value)
                    }
                  />
                </Field>

                <Field label="Selling price (₹)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={newProduct.sellingPrice}
                    onChange={(event) =>
                      updateNewProduct('sellingPrice', event.target.value)
                    }
                  />
                </Field>

                <Field label="GST rate (%)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={newProduct.gstRate}
                    onChange={(event) =>
                      updateNewProduct('gstRate', event.target.value)
                    }
                  />
                </Field>

                <Field label="Minimum stock">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="any"
                    value={newProduct.minStock}
                    onChange={(event) =>
                      updateNewProduct('minStock', event.target.value)
                    }
                  />
                </Field>

                <label className="flex items-center gap-3 rounded-md border border-line p-3">
                  <input
                    type="checkbox"
                    checked={newProduct.tracksExpiry}
                    onChange={(event) =>
                      updateNewProduct(
                        'tracksExpiry',
                        event.target.checked
                      )
                    }
                  />
                  <span className="text-sm font-medium">
                    This product tracks expiry dates
                  </span>
                </label>
              </div>

              <div className="space-y-4 border-t border-line pt-5">
                <h2 className="font-bold">Initial batch details</h2>

                <BatchFields
                  batch={batch}
                  updateBatch={updateBatch}
                  tracksExpiry={newProduct.tracksExpiry}
                  unitName={
                    units.find(
                      (unit) => String(unit.id) === newProduct.unitId
                    )?.name ?? 'units'
                  }
                />
              </div>

              <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-950">
                A product barcode and a separate batch barcode will be
                generated automatically. Enter the expiry date above when
                expiry tracking is enabled.
              </p>

              <Button
                type="submit"
                disabled={busy}
                className="min-h-14 w-full"
              >
                {busy ? 'Creating product…' : 'Create product and batch'}
              </Button>
            </form>
          </>
        )}

        {/* SUCCESS */}

        {step === 'done' && success && (
          <div role="status" className="space-y-4 py-8 text-center">
            <CircleCheck
              size={72}
              className="mx-auto text-leaf"
            />

            <h1 className="text-2xl font-bold">
              {success.title}
            </h1>

            <p className="text-lg">{success.message}</p>

            {success.batch && (
              <div className="rounded-lg border border-line bg-paper p-4 text-left">
                <p className="font-bold">Generated batch details</p>

                <p className="mt-2 text-sm">
                  Batch number: {success.batch.batchNumber || '—'}
                </p>

                <p className="mt-1 break-all text-sm">
                  Batch barcode: {success.batch.barcode || '—'}
                </p>

                <p className="mt-1 text-sm">
                  Quantity: {qty(success.batch.qtyReceived)}
                </p>
              </div>
            )}

            <Button
              onClick={goHome}
              className="min-h-14 w-full text-lg"
            >
              Back to staff home
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
