import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api, errorText } from './api';

export function Button({ kind = 'main', className = '', ...props }) {
  const kinds = {
    main: 'bg-leaf text-white hover:bg-forest',
    plain: 'bg-white border border-line hover:border-leaf',
    danger: 'bg-red-800 text-white hover:bg-red-900',
  };
  return (
    <button type="button" {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold whitespace-nowrap disabled:opacity-50 ${kinds[kind]} ${className}`} />
  );
}

export const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="mb-1 block font-medium">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
  </label>
);

export const Page = ({ title, action, children }) => (
  <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{action}</div>
    </div>
    {children}
  </>
);

export const Panel = ({ title, children }) => (
  <section className="mb-6 overflow-x-auto rounded-md border border-line bg-white">
    {title && <h2 className="border-b border-line px-4 py-3 text-lg font-semibold">{title}</h2>}
    {children}
  </section>
);

export const Note = ({ children }) => <p className="px-4 py-8 text-center text-soft">{children}</p>;

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(640px,calc(100%-24px))] rounded-lg bg-white p-5 text-ink backdrop:bg-black/40">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center"><X /></button>
      </div>
      {children}
    </dialog>
  );
}

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((message, bad = false) => {
    clearTimeout(timer.current);
    setToast({ message, bad });
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-3 bottom-4 z-50 flex justify-center">
        {toast && (
          <p className={`rounded-md px-5 py-3 font-medium text-white ${toast.bad ? 'bg-red-800' : 'bg-forest'}`}>{toast.message}</p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useLoad(url) {
  const [state, setState] = useState({ data: null, error: '' });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const call = ++latest.current;
    try {
      const { data } = await api.get(url);
      if (call === latest.current) setState({ data, error: '' });
    } catch (e) {
      if (call === latest.current) setState({ data: null, error: errorText(e) });
    }
  }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

// Runs a save, shows errors inside the form, and blocks double clicks
export function useSave(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (values) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await action(values); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  return { save, busy, error };
}

export const FormEnd = ({ busy, error, label = 'Save' }) => (
  <div className="mt-5">
    {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-red-900">{error}</p>}
    <Button type="submit" disabled={busy} className="w-full">{label}</Button>
  </div>
);
