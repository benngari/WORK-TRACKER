import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Briefcase, Building2, MapPin, CalendarCheck, Table2, Smartphone,
  AlertCircle, FileText, CalendarDays, BarChart3, Archive, Trash2, Settings, Wallet,
  Receipt, FileSpreadsheet, ScrollText, Activity, PiggyBank, TrendingUp, Award, Sunset,
  Scale, CalendarRange, LayoutGrid, ChevronDown, ChevronRight, Users, Sparkles, FileDown,
} from 'lucide-react';
import api from '../api/axios';
import ModeSwitch from './ModeSwitch.jsx';
import { useAppMode } from '../utils/appMode.js';

const dashboard = { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true };

// the menu in small groups that make sense together
const groups = [
  {
    key: 'work', label: 'Work',
    items: [
      { to: '/jobs', label: 'Jobs', icon: Briefcase },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays },
      { to: '/today', label: 'End of Day', icon: Sunset },
      { to: '/documents', label: 'Job Cards / Documents', icon: FileText },
    ],
  },
  {
    key: 'people', label: 'Clients & Sites',
    items: [
      { to: '/clients', label: 'Clients / Companies', icon: Building2 },
      { to: '/sites', label: 'Sites & Locations', icon: MapPin },
    ],
  },
  {
    key: 'money', label: 'Money',
    items: [
      { to: '/ledger', label: 'Payment Ledger', icon: Table2 },
      { to: '/mpesa', label: 'M-PESA Payments', icon: Smartphone },
      { to: '/outstanding', label: 'Outstanding Payments', icon: AlertCircle, badgeKey: 'outstanding' },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/income', label: 'Other Income', icon: PiggyBank },
    ],
  },
  {
    key: 'reports', label: 'Client Reports',
    items: [
      { to: '/client-balance', label: 'Client Balance', icon: Scale },
      { to: '/statement', label: 'Client Statement', icon: FileSpreadsheet },
      { to: '/month-end', label: 'Month-End Pack', icon: FileDown },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    key: 'insights', label: 'Insights',
    items: [
      { to: '/glance', label: 'At a Glance', icon: LayoutGrid },
      { to: '/ask', label: 'Ask My Data', icon: Sparkles },
      { to: '/profit', label: 'Monthly Profit', icon: TrendingUp },
      { to: '/year', label: 'Year in Review', icon: CalendarRange },
      { to: '/rankings', label: 'Site Ranking', icon: Award },
    ],
  },
  {
    key: 'admin', label: 'Records & Settings',
    items: [
      { to: '/historical', label: 'Historical Records', icon: Archive },
      { to: '/health', label: 'Data Health', icon: Activity },
      { to: '/audit', label: 'Audit Log', icon: ScrollText },
      { to: '/trash', label: 'Trash', icon: Trash2 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

// the menu while the app is in Casual mode (people you pay)
const casualItems = [
  { to: '/casuals', label: 'Casual Workers', icon: Users },
  { to: '/sites', label: 'Sites & Locations', icon: MapPin },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const STORE = 'wt_nav_open';
const readOpen = () => {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; }
};
const matches = (item, path) => (item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`));
const groupOf = (path) => (groups.find((g) => g.items.some((i) => matches(i, path))) || {}).key;

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
    isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
  }`;

export default function Sidebar({ open, onClose }) {
  const { pathname } = useLocation();
  const mode = useAppMode();
  const casual = mode === 'casual';
  const [overdueCount, setOverdueCount] = useState(0);
  const [openGroups, setOpenGroups] = useState(() => {
    const active = groupOf(pathname);
    return active ? { ...readOpen(), [active]: true } : readOpen();
  });

  useEffect(() => {
    api.get('/reports/overdue-summary').then((res) => setOverdueCount(res.data.count)).catch(() => {});
  }, []);

  // the group you are in is always open
  useEffect(() => {
    const active = groupOf(pathname);
    if (active) setOpenGroups((o) => (o[active] ? o : { ...o, [active]: true }));
  }, [pathname]);

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(openGroups)); } catch (e) { /* ignore */ }
  }, [openGroups]);

  const toggle = (key) => setOpenGroups((o) => ({ ...o, [key]: !o[key] }));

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
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold ${casual ? 'bg-amber-500' : 'bg-brand-500'}`}>
            {casual ? <Users size={18} /> : <Wallet size={18} />}
          </div>
          <div>
            <div className="text-white font-semibold leading-tight">Work Tracker</div>
            <div className="text-[11px] text-slate-400 leading-tight" data-mode-label="1">{casual ? 'Casual Workers mode' : 'Jobs & Payments'}</div>
          </div>
        </div>

        <div className="px-3 pt-3">
          <ModeSwitch onDone={onClose} />
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5" data-sidebar-nav="1">
          {casual && (
            <div className="space-y-0.5" data-casual-menu="1">
              {casualItems.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={onClose} className={linkClass}>
                  <Icon size={17} />
                  <span className="flex-1">{label}</span>
                </NavLink>
              ))}
            </div>
          )}

          {!casual && (
          <NavLink to={dashboard.to} end onClick={onClose} className={linkClass}>
            <dashboard.icon size={17} />
            <span className="flex-1">{dashboard.label}</span>
          </NavLink>
          )}

          {!casual && groups.map((g) => {
            const isOpen = !!openGroups[g.key];
            return (
              <div key={g.key} data-nav-section={g.key}>
                <button
                  type="button"
                  onClick={() => toggle(g.key)}
                  aria-expanded={isOpen}
                  data-nav-group={g.key}
                  className="w-full flex items-center gap-2 px-3 pt-3.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-300"
                >
                  <span className="flex-1 text-left">{g.label}</span>
                  {!isOpen && overdueCount > 0 && g.items.some((i) => i.badgeKey === 'outstanding') && (
                    <span className="bg-red-500 text-white text-[11px] font-semibold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5" data-group-badge="1">
                      {overdueCount}
                    </span>
                  )}
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {isOpen && (
                  <div className="space-y-0.5">
                    {g.items.map(({ to, label, icon: Icon, badgeKey }) => (
                      <NavLink key={to} to={to} onClick={onClose} className={linkClass}>
                        <Icon size={17} />
                        <span className="flex-1">{label}</span>
                        {badgeKey === 'outstanding' && overdueCount > 0 && (
                          <span className="bg-red-500 text-white text-[11px] font-semibold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5">
                            {overdueCount}
                          </span>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}