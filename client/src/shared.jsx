import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera as CameraIcon } from 'lucide-react';
import { api, errorText, query, qty } from './api';
import { Button, Field, useToast } from './ui';
import { Camera } from './Labour';

export const Text = ({ label, hint, ...props }) => (
  <Field label={label} hint={hint}>
    <input className="input" {...props} />
  </Field>
);

export const Choose = ({ label, options, ...props }) => (
  <Field label={label}>
    <select className="input" {...props}>
      {options.map(([v, t]) => (
        <option key={v} value={v}>{t}</option>
      ))}
    </select>
  </Field>
);

export const methods = [
  ['CASH', 'Cash'],
  ['UPI', 'UPI'],
  ['CARD', 'Card'],
  ['BANK', 'Bank'],
  ['COD', 'Cash on delivery'],
];

export const Print = ({ children }) =>
  createPortal(
    <div className="print-sheet">{children}</div>,
    document.body
  );

export function useDebounced(value, ms = 300) {
  const [slow, setSlow] = useState(value);

  useEffect(() => {
    const t = setTimeout(() => setSlow(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);

  return slow;
}

export function Pager({ page, total, size = 50, onPage }) {
  const pages = Math.ceil(total / size);

  if (pages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-4">
      <Button
        kind="plain"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </Button>

      Page {page} of {pages}

      <Button
        kind="plain"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

function Finder({ label, find, show, onPick, onEnter }) {
  const [text, setText] = useState('');
  const [items, setItems] = useState([]);
  const slow = useDebounced(text.trim());
  const toast = useToast();

  useEffect(() => {
    let active = true;

    if (!slow) {
      setItems([]);
      return undefined;
    }

    find(slow)
      .then((r) => active && setItems(r))
      .catch((e) => toast(errorText(e), true));

    return () => {
      active = false;
    };
  }, [slow]);

  const pick = (item) => {
    setText('');
    setItems([]);
    onPick(item);
  };

  const enter = async (e) => {
    if (e.key !== 'Enter') return;

    e.preventDefault();

    if (!text.trim()) return;

    try {
      const found = await find(text.trim());

      const item = onEnter
        ? await onEnter(found, text.trim())
        : found.length === 1
          ? found[0]
          : null;

      if (item) {
        pick(item);
      } else if (found.length) {
        setItems(found);
      } else {
        toast('Nothing found.', true);
      }
    } catch (err) {
      toast(errorText(err), true);
    }
  };

  return (
    <div className="relative">
      <Text
        label={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={enter}
        autoComplete="off"
      />

      {slow && text.trim() && items.length > 0 && (
        <ul className="absolute inset-x-0 z-20 max-h-72 overflow-auto rounded-md border border-line bg-white">
          {items.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                className="min-h-11 w-full px-3 py-2 text-left hover:bg-paper"
                onClick={() => pick(i)}
              >
                {show(i)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductPicker({ onPick }) {
  const [camera, setCamera] = useState(false);
  const toast = useToast();

  const find = async (search) =>
    (await api.get(query('/owner/products', { search }))).data.items;

  const resolveBarcode = async (code) => {
    const barcode = code.trim();

    if (!barcode) return null;

    // First check the normal product barcode.
    const products = await find(barcode);
    const product = products.find((p) => p.barcode === barcode);

    if (product) return product;

    // If not found, check the individual batch barcode.
    const { data } = await api.get(
      `/scan/${encodeURIComponent(barcode)}`
    );

    // Retrieve the complete product object for billing.
    const matches = await find(data.name);
    const batchProduct = matches.find((p) => p.id === data.id);

    if (!batchProduct) {
      throw new Error('Product not found.');
    }

    // Preserve the exact batch information.
    return {
      ...batchProduct,
      batchId: data.batchId,
      batchNumber: data.batchNumber,
      batchBarcode: data.barcode,
      batchAvailableQuantity: data.availableQuantity,
    };
  };

  const scanned = async (code) => {
    setCamera(false);

    try {
      const product = await resolveBarcode(code);

      if (product) onPick(product);
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const enterBarcode = async (_items, code) => {
    try {
      return await resolveBarcode(code);
    } catch (e) {
      toast(errorText(e), true);
      return null;
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Finder
          label="Add product (type name or scan barcode)"
          find={find}
          onEnter={enterBarcode}
          onPick={onPick}
          show={(p) => `${p.name} (${qty(p.stockQty)} ${p.unit.name})`}
        />

        <Button
          kind="plain"
          aria-label="Scan with camera"
          onClick={() => setCamera(!camera)}
        >
          <CameraIcon />
        </Button>
      </div>

      {camera && (
        <div className="max-w-xs">
          <Camera onCode={scanned} />
        </div>
      )}
    </div>
  );
}

export function PartyPicker({ type, value, onPick }) {
  const label = type === 'CUSTOMER' ? 'Customer' : 'Supplier';

  if (value) {
    return (
      <div>
        <p className="mb-1 font-medium">{label}</p>

        <div className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-line bg-white pl-3">
          <span>{value.name} {value.phone}</span>

          <Button kind="plain" onClick={() => onPick(null)}>
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Finder
      label={`${label} (name or phone)`}
      onPick={onPick}
      show={(p) => `${p.name} ${p.phone ?? ''}`}
      find={async (search) =>
        (await api.get(query('/owner/parties', { type, search }))).data.items
      }
    />
  );
}