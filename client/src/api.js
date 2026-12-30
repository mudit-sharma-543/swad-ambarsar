import axios from 'axios';

const KEY = 'swad-session';
export const getSession = () => {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};
export const saveSession = (session) => localStorage.setItem(KEY, JSON.stringify(session));
export const logout = () => {
  localStorage.removeItem(KEY);
  window.location.assign('/login');
};

export const api = axios.create({ baseURL: '/api', timeout: 20000 });
api.interceptors.request.use((config) => {
  const token = getSession()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && error.config.url !== '/login') logout();
  return Promise.reject(error);
});

export const errorText = (error) =>
  error.response?.data?.message ?? 'No connection. Please check the internet and try again.';

// Remove empty boxes before sending a form
export const clean = (values) =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v != null));
export const query = (url, params) => `${url}?${new URLSearchParams(clean(params))}`;

export const rupees = (v) =>
  Number(v).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
export const qty = (v) => Number(v).toLocaleString('en-IN', { maximumFractionDigits: 3 });
export const showDate = (v) =>
  new Date(v).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
export const showTime = (v) =>
  new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
export const today = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

export function downloadCsv(filename, rows) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
