import axios from 'axios';

const KEY = 'swad-session';

// Session management
export const getSession = () => {
  try {
    const session = localStorage.getItem(KEY);
    return session ? JSON.parse(session) : null;
  } catch {
    return null;
  }
};

export const saveSession = (session) => {
  localStorage.setItem(KEY, JSON.stringify(session));
};

export const logout = () => {
  localStorage.removeItem(KEY);
  window.location.assign('/login');
};

// Axios instance
export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
});

// Attach authentication token
api.interceptors.request.use((config) => {
  const token = getSession()?.token;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Handle authentication errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url;

    if (
      error.response?.status === 401 &&
      requestUrl !== '/login'
    ) {
      logout();
    }

    return Promise.reject(error);
  }
);

// Error handling
export const errorText = (error) => {
  return (
    error.response?.data?.message ||
    error.message ||
    'No connection. Please check the internet and try again.'
  );
};

// Remove empty values before sending forms
export const clean = (values) =>
  Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) => value !== '' && value != null
    )
  );

// Build query strings
export const query = (url, params = {}) => {
  const searchParams = new URLSearchParams(clean(params));
  const queryString = searchParams.toString();

  return queryString ? `${url}?${queryString}` : url;
};

// Currency formatting
export const rupees = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  });

// Quantity formatting
export const qty = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 3,
  });

// Date formatting
export const showDate = (value) => {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// Date and time formatting
export const showTime = (value) => {
  if (!value) return '—';

  return new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

// Current date in Indian timezone
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

// CSV download utility
export function downloadCsv(filename, rows) {
  const cell = (value) => {
    let str = String(value ?? '');

    // Prevent CSV formula injection
    if (/^[=+\-@]/.test(str) && Number.isNaN(Number(str))) {
      str = `'${str}`;
    }

    return `"${str.replaceAll('"', '""')}"`;
  };

  const csv =
    '\uFEFF' +
    rows.map((row) => row.map(cell).join(',')).join('\r\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}