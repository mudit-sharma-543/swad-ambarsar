
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import {
  Building2,
  CalendarClock,
  ChartColumn,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { logout } from './api';

const links = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/bills', 'Bills', ReceiptText],
  ['/products', 'Products and stock', Package],
  ['/categories', 'Categories', FolderTree],
  ['/expiry', 'Expiry', CalendarClock],
  ['/purchases', 'Purchases', ShoppingCart],
  ['/customers', 'Customers', UserRound],
  ['/suppliers', 'Suppliers', Building2],
  ['/online', 'Online orders', Globe],
  ['/deliveries', 'Deliveries', Truck],
  ['/movements', 'Stock history', History],
  ['/reports', 'Reports', ChartColumn],
  ['/staff', 'Staff', Users],
  ['/settings', 'Settings', Settings],
];

export default function OwnerLayout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">

      <aside className="owner-sidebar bg-forest text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">

        {/* Brand */}
        <div className="owner-sidebar-brand">
          <div className="owner-sidebar-logo">S</div>

          <div className="min-w-0">
            <p className="text-base font-bold tracking-wide">
              Swad Ambarsar
            </p>
            <p className="mt-1 text-[10px] tracking-[0.16em] text-white/50 uppercase">
              Store management
            </p>
          </div>

          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="owner-menu-button ml-auto lg:hidden"
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        {/* Navigation */}
        <nav
          className={`owner-sidebar-nav ${
            open ? 'block' : 'hidden'
          } lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto`}
        >
          <p className="owner-nav-heading">MAIN MENU</p>

          <div className="space-y-1">
            {links.slice(0, 6).map(([to, label, Icon]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `owner-nav-item ${isActive ? 'owner-nav-item-active' : ''}`
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>

          <p className="owner-nav-heading">BUSINESS</p>

          <div className="space-y-1">
            {links.slice(6, 10).map(([to, label, Icon]) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `owner-nav-item ${isActive ? 'owner-nav-item-active' : ''}`
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>

          <p className="owner-nav-heading">MANAGEMENT</p>

          <div className="space-y-1">
            {links.slice(10).map(([to, label, Icon]) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `owner-nav-item ${isActive ? 'owner-nav-item-active' : ''}`
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={logout}
            className="owner-logout-button mt-5 lg:mt-auto"
          >
            <LogOut size={19} />
            <span>Log out</span>
          </button>
        </nav>
      </aside>

      {/* Existing page content */}
      <main className="min-w-0 p-4 md:p-8">
        <Outlet />
      </main>

    </div>
  );
}
