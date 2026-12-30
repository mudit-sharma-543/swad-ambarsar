
import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { ArrowDownToLine, ArrowUpFromLine, CircleCheck, LogOut } from 'lucide-react';
import { api, errorText, getSession, logout, qty } from './api';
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
      .decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, (result, _error, c) => {
        if (!result || closed) return;
        closed = true;
        c.stop();
        handler.current(result.getText());
      })
      .then((c) => { controls = c; if (closed) c.stop(); })
      .catch(() => { if (!closed) setProblem('Camera did not open. Allow the camera, or type the barcode.'); });
    return () => { closed = true; controls?.stop(); };
  }, []);

  if (problem) return <p className="rounded-md bg-amber-50 p-4 text-amber-950">{problem}</p>;
  return <video ref={video} muted playsInline className="aspect-square w-full rounded-lg bg-black object-cover" />;
}

function Choice({ active, onClick, icon: Icon, children }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-lg border-2 text-lg font-bold ${active ? 'border-forest bg-forest text-white' : 'border-line bg-white'}`}>
      <Icon />{children}
    </button>
  );
}

export default function Labour() {
  const [step, setStep] = useState('scan');
  const [product, setProduct] = useState(null);
  const [type, setType] = useState('');
  const [amount, setAmount] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const requestId = useRef('');

  const restart = () => {
    setStep('scan');
    setProduct(null);
    setType('');
    setAmount('');
    setCode('');
    setMessage('');
  };

  const find = async (barcode) => {
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.get(`/scan/${encodeURIComponent(barcode.trim())}`);
      requestId.current = crypto.randomUUID();
      setProduct(data);
      setStep('entry');
    } catch (e) {
      setMessage(errorText(e));
      setCode('');
      setScanKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');

    try {
      const { data } = await api.post('/stock', {
        requestId: requestId.current,
        productId: product.id,
        ...(type === 'STOCK_OUT' && product.batchId
          ? { batchId: product.batchId }
          : {}),
        type,
        quantity: amount,
      });

      setMessage(data.alreadySaved
        ? 'This entry was already saved. Please check the stock before entering it again.'
        : `${amount} ${product.unit} ${type === 'STOCK_IN' ? 'added. The owner may need to check the expiry date first.' : 'removed.'}`);

      setStep('done');
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header className="flex items-center justify-between bg-forest px-4 py-3 text-white">
        <div>
          <p className="font-bold">Swad Ambarsar</p>
          <p className="text-sm">{getSession()?.name}</p>
        </div>
        <button type="button" onClick={logout} className="flex min-h-11 items-center gap-2">
          <LogOut size={20} />Log out
        </button>
      </header>

      <main className="space-y-4 p-4">
        {message && step !== 'done' && (
          <p role="alert" className="rounded-md bg-red-50 p-4 font-medium text-red-900">
            {message}
          </p>
        )}

        {step === 'scan' && (
          <>
            <h1 className="text-2xl font-bold">Scan the barcode</h1>
            <Camera key={scanKey} onCode={find} />

            <form className="space-y-3" onSubmit={(e) => {
              e.preventDefault();
              if (code.trim() && !busy) find(code);
            }}>
              <Field label="Or type the barcode">
                <input
                  className="input text-lg"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="off"
                  autoFocus={window.matchMedia('(pointer: fine)').matches}
                />
              </Field>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'Finding…' : 'Find product'}
              </Button>
            </form>
          </>
        )}

        {step === 'entry' && (
          <form onSubmit={confirm} className="space-y-5">
            <div>
              <p className="text-soft">{product.category}</p>
              <h1 className="text-2xl font-bold">{product.name}</h1>

              {product.batchId && (
                <div className="mt-2 rounded-md border border-line bg-paper p-3">
                  <p className="font-semibold">Specific batch scanned</p>
                  <p className="break-all text-sm text-soft">{product.barcode}</p>
                </div>
              )}

              <p className="mt-2 text-lg">
                Available: <strong>{qty(product.availableQuantity)} {product.unit}</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Choice active={type === 'STOCK_IN'} onClick={() => setType('STOCK_IN')} icon={ArrowDownToLine}>
                Stock In
              </Choice>
              <Choice active={type === 'STOCK_OUT'} onClick={() => setType('STOCK_OUT')} icon={ArrowUpFromLine}>
                Stock Out
              </Choice>
            </div>

            {type === 'STOCK_OUT' && (
              <p className="rounded-md bg-amber-50 p-3 text-amber-950">
                Do not use this for billed items. The bill reduces their stock.
                {product.batchId && ' Stock will be removed from this specific batch only.'}
              </p>
            )}

            <Field label={`Quantity (${product.unit})`}>
              <input
                className="input min-h-14 text-2xl font-bold"
                inputMode="decimal"
                pattern="[0-9]*[.]?[0-9]+"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoComplete="off"
              />
            </Field>

            <Button type="submit" disabled={!type || !amount || busy} className="min-h-14 w-full text-lg">
              {busy ? 'Saving…' : 'Confirm'}
            </Button>

            <Button kind="plain" onClick={restart} disabled={busy} className="w-full">
              Cancel
            </Button>
          </form>
        )}

        {step === 'done' && (
          <div role="status" className="space-y-4 py-10 text-center">
            <CircleCheck size={72} className="mx-auto text-leaf" />
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <p className="text-lg">{message}</p>
            <Button onClick={restart} className="min-h-14 w-full text-lg">
              Scan next product
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
