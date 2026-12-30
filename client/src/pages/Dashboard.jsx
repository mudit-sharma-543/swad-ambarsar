
import { Link } from 'react-router';
import {
  Wallet,
  Package,
  CalendarClock,
  ClipboardCheck,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Boxes,
} from 'lucide-react';

import { qty, rupees } from '../api';
import { Note, Page, Panel, useLoad } from '../ui';

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className="dashboard-stat">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-soft">{title}</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink">
            {value}
          </h2>
          <p className="mt-1 text-xs text-soft">{subtitle}</p>
        </div>

        <div className={`dashboard-stat-icon ${color}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data, error } = useLoad('/owner/dashboard');

  if (!data) return <Note>{error || 'Loading…'}</Note>;

  const tasks = [
    [data.expired, 'Expired batches', 'Require immediate review', 'expired'],
    [data.within7, 'Expiring within 7 days', 'Review these batches soon', 'urgent'],
    [
      data.within30,
      `Expiring within ${data.warnDays} days`,
      'Upcoming expiry dates',
      'warning',
    ],
    [
      data.waiting,
      'Stock entries awaiting review',
      'Entries waiting for your check',
      'pending',
    ],
  ].filter(([count]) => count > 0);

  const expiryCount = data.expired + data.within7 + data.within30;

  return (
    <Page title="Dashboard">

      <div className="dashboard space-y-7">

        {/* Welcome header */}
        <div className="dashboard-welcome">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-[#d6bb83] uppercase">
              Store overview
            </p>

            <h2 className="mt-2 text-2xl font-bold text-white md:text-3xl">
              Welcome to your dashboard
            </h2>

            <p className="mt-2 text-sm text-white/65">
              Here's an overview of your store's inventory and operations.
            </p>
          </div>

          <div className="dashboard-welcome-icon">
            <Boxes size={35} />
          </div>
        </div>

        {/* Overview */}
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Package size={19} className="text-leaf" />
            <h3 className="font-bold text-ink">Business overview</h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Stock value"
              value={rupees(data.stockValue)}
              subtitle="At purchase price"
              icon={Wallet}
              color="green"
            />

            <StatCard
              title="Total products"
              value={data.products}
              subtitle="Products in inventory"
              icon={Package}
              color="blue"
            />

            <StatCard
              title="Expiring batches"
              value={expiryCount}
              subtitle="Require expiry monitoring"
              icon={CalendarClock}
              color="amber"
            />

            <StatCard
              title="Pending checks"
              value={data.waiting}
              subtitle="Stock entries awaiting review"
              icon={ClipboardCheck}
              color="purple"
            />

          </div>
        </section>

        {/* Attention */}
        <section className="dashboard-section">
          <div className="dashboard-section-header">
            <div>
              <h3 className="font-bold text-ink">Needs your attention</h3>
              <p className="mt-1 text-xs text-soft">
                Important inventory activities requiring your attention.
              </p>
            </div>

            <span className="dashboard-section-count">
              {tasks.reduce((sum, task) => sum + task[0], 0)} pending
            </span>
          </div>

          {tasks.length === 0 ? (
            <div className="py-9 text-center">
              <CheckCircle2
                size={35}
                className="mx-auto mb-3 text-leaf"
              />
              <p className="font-semibold text-ink">
                Everything looks good!
              </p>
              <p className="mt-1 text-sm text-soft">
                Nothing urgent today.
              </p>
            </div>
          ) : (
            <div>
              {tasks.map(([count, label, description, type]) => (
                <Link
                  key={label}
                  to="/expiry"
                  className="dashboard-task"
                >
                  <div className={`dashboard-task-icon ${type}`}>
                    <AlertTriangle size={19} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{label}</p>
                    <p className="mt-1 text-xs text-soft">
                      {description}
                    </p>
                  </div>

                  <strong className={`dashboard-task-count ${type}`}>
                    {count}
                  </strong>

                  <ArrowRight size={17} className="text-soft" />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Low stock */}
        <section className="dashboard-section">
          <div className="dashboard-section-header">
            <div>
              <h3 className="font-bold text-ink">Low stock products</h3>
              <p className="mt-1 text-xs text-soft">
                Products below their minimum stock level.
              </p>
            </div>

            <span className="dashboard-section-count">
              {data.lowStock.length} products
            </span>
          </div>

          {data.lowStock.length === 0 ? (
            <div className="py-9 text-center">
              <CheckCircle2
                size={35}
                className="mx-auto mb-3 text-leaf"
              />
              <p className="font-semibold text-ink">
                Stock levels look healthy
              </p>
              <p className="mt-1 text-sm text-soft">
                No product is below its minimum stock.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table dashboard-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="num">In stock</th>
                    <th className="num">Minimum stock</th>
                    <th className="num">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {data.lowStock.map((p) => (
                    <tr key={p.id}>
                      <td className="font-semibold">{p.name}</td>

                      <td className="num font-semibold">
                        {qty(p.stockQty)} {p.unit}
                      </td>

                      <td className="num">
                        {qty(p.minStock)}
                      </td>

                      <td className="num">
                        <span className="dashboard-low-badge">
                          <AlertTriangle size={13} />
                          Low stock
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
    </Page>
  );
}
