import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Briefcase, Building2, MapPin, CalendarCheck, Table2, Smartphone,
  AlertCircle, FileText, CalendarDays, BarChart3, Archive, Trash2, Settings, Wallet,
  Receipt, FileSpreadsheet, ScrollText, Activity, PiggyBank,
} from 'lucide-react';
import { TrendingUp } from 'lucide-react';
import { Award, Sunset } from 'lucide-react';
import { Scale } from 'lucide-react';
import { CalendarRange } from 'lucide-react';
import api from '../api/axios';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/clients', label: 'Clients / Companies', icon: Building2 },
  { to: '/sites', label: 'Sites & Locations', icon: MapPin },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/ledger', label: 'Payment Ledger', icon: Table2 },
  { to: '/mpesa', label: 'M-PESA Payments', icon: Smartphone },
  { to: '/outstanding', label: 'Outstanding Payments', icon: AlertCircle, badgeKey: 'outstanding' },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/income', label: 'Other Income', icon: PiggyBank },
  { to: '/client-balance', label: 'Client Balance', icon: Scale },
  { to: '/statement', label: 'Client Statement', icon: FileSpreadsheet },
  { to: '/documents', label: 'Job Cards / Documents', icon: FileText },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/profit', label: 'Monthly Profit', icon: TrendingUp },
  { to: '/year', label: 'Year in Review', icon: CalendarRange },
  { to: '/rankings', label: 'Site Ranking', icon: Award },
  { to: '/today', label: 'End of Day', icon: Sunset },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/historical', label: 'Historical Records', icon: Archive },
  { to: '/trash', label: 'Trash', icon: Trash2 },
  { to: '/audit', label: 'Audit Log', icon: ScrollText },
  { to: '/health', label: 'Data Health', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  const [overdueCount, setOverdueCount] = useState(0);

  useEffect(() => {
    api.get('/reports/overdue-summary').then((res) => setOverdueCount(res.data.count)).catch(() => {});
  }, []);

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/30 z-30 lg:hidden no-print" onClick={onClose} />
      )}
      <aside
        className={`no-print fixed lg:static z-40 top-0 left-0 h-full w-64 bg-ink-900 text-slate-300 flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-2 px-5 py-5 border-b border-white/10">
          <div className="w-9 h-9 rounded-lg bg-brand-500 flex items-center justify-center text-white font-bold">
            <Wallet size={18} />
          </div>
          <div>
            <div className="text-white font-semibold leading-tight">Work Tracker</div>
            <div className="text-[11px] text-slate-400 leading-tight">Jobs & Payments</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end, badgeKey }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={17} />
              <span className="flex-1">{label}</span>
              {badgeKey === 'outstanding' && overdueCount > 0 && (
                <span className="bg-red-500 text-white text-[11px] font-semibold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5">
                  {overdueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}