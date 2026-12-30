import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Building2, CalendarClock, ChartColumn, FolderTree, Globe, History, LayoutDashboard, LogOut, Menu, Package, ReceiptText, Settings, ShoppingCart, Truck, UserRound, Users } from 'lucide-react';
import { logout } from './api';

const links = [
  ['/', 'Dashboard', LayoutDashboard], ['/bills', 'Bills', ReceiptText],
  ['/products', 'Products and stock', Package], ['/categories', 'Categories', FolderTree],
  ['/expiry', 'Expiry', CalendarClock], ['/purchases', 'Purchases', ShoppingCart],
  ['/customers', 'Customers', UserRound], ['/suppliers', 'Suppliers', Building2],
  ['/online', 'Online orders', Globe], ['/deliveries', 'Deliveries', Truck],
  ['/movements', 'Stock history', History], ['/reports', 'Reports', ChartColumn],
  ['/staff', 'Staff', Users], ['/settings', 'Settings', Settings],
];

export default function OwnerLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="bg-forest text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between px-5 py-4">
          <p className="text-xl font-bold">Swad Ambarsar</p>
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}
            className="grid size-11 place-items-center lg:hidden"><Menu /></button>
        </div>
        <nav className={`${open ? 'block' : 'hidden'} px-3 pb-4 lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto`}>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-3 ${isActive ? 'bg-white font-semibold text-forest' : 'hover:bg-white/10'}`}>
              <Icon size={20} />{label}
            </NavLink>
          ))}
          <button type="button" onClick={logout} className="flex min-h-11 items-center gap-3 px-3 lg:mt-auto"><LogOut size={20} />Log out</button>
        </nav>
      </aside>
      <main className="p-4 md:p-8"><Outlet /></main>
    </div>
  );
}
