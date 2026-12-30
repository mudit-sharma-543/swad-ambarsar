import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import '@fontsource/mukta-mahee/400.css';
import '@fontsource/mukta-mahee/500.css';
import '@fontsource/mukta-mahee/600.css';
import '@fontsource/mukta-mahee/700.css';
import './index.css';
import { getSession } from './api';
import { ToastProvider } from './ui';
import Login from './Login';
import Labour from './Labour';
import OwnerLayout from './OwnerLayout';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Categories from './pages/Categories';
import Expiry from './pages/Expiry';
import Movements from './pages/Movements';
import Staff from './pages/Staff';
import Billing from './pages/Billing';
import Purchases from './pages/Purchases';
import Parties from './pages/Parties';
import Deliveries from './pages/Deliveries';
import Online from './pages/Online';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import SalesHistory from './pages/SalesHistory';

function Only({ role, children }) {
  const session = getSession();
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== role) return <Navigate to={session.role === 'OWNER' ? '/' : '/scan'} replace />;
  return children;
}

createRoot(document.getElementById('root')).render(
  <ToastProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/scan" element={<Only role="LABOUR"><Labour /></Only>} />
        <Route path="/" element={<Only role="OWNER"><OwnerLayout /></Only>}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="categories" element={<Categories />} />
          <Route path="expiry" element={<Expiry />} />
          <Route path="movements" element={<Movements />} />
          <Route path="staff" element={<Staff />} />
          <Route path="bills" element={<Billing />} />
          <Route path="purchases" element={<Purchases />} />
          <Route path="customers" element={<Parties key="c" type="CUSTOMER" />} />
          <Route path="suppliers" element={<Parties key="s" type="SUPPLIER" />} />
          <Route path="deliveries" element={<Deliveries />} />
          <Route path="online" element={<Online />} />
          <Route path="reports" element={<Reports />} />
          <Route path="sales-history" element={<SalesHistory />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </ToastProvider>,
);
