import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Home, Wallet, Plus, BarChart3, Menu, X, CalendarCheck, Smartphone, Receipt, Users, HardHat, ArrowLeftRight, UserPlus, Briefcase } from 'lucide-react';
import { setMode, useAppMode } from '../utils/appMode.js';

const MONEY = ['/ledger', '/mpesa', '/outstanding', '/expenses', '/income'];
const REPORTS = ['/reports', '/client-balance', '/statement'];
const inList = (list, path) => list.some((p) => path === p || path.startsWith(`${p}/`));

// each of these pages opens its add form when the address has ?new=1
const ADD = [
  { to: '/jobs', label: 'New job', hint: 'Client, site, date and rate', Icon: Briefcase },
  { to: '/mpesa', label: 'Add a payment', hint: 'Paste the M-PESA message', Icon: Smartphone },
  { to: '/expenses', label: 'Add an expense', hint: 'Materials, fares and other costs', Icon: Receipt },
];

// Casual mode: add work, pay a casual or add a casual (the Casual Workers page opens the right form)
const CASUAL_ADD = [
  { to: '/casuals?new=work', label: 'Add work', hint: 'Days a casual worked at a site', Icon: HardHat },
  { to: '/casuals?new=pay', label: 'Pay a casual', hint: 'Cash or paste the M-PESA message', Icon: Wallet },
  { to: '/casuals?new=casual', label: 'Add a casual', hint: 'A new person you pay', Icon: UserPlus },
];

const tab = (active) =>
  `flex flex-col items-center justify-center gap-0.5 min-w-[64px] h-full text-[11px] font-semibold ${active ? 'text-white' : 'text-slate-300'}`;

// Phone only: the pages you use most, and one big + to add a visit, payment or expense.
export default function BottomBar({ onMore, onForce }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const mode = useAppMode();
  const casual = mode === 'casual';
  const [sheet, setSheet] = useState(false);

  useEffect(() => { setSheet(false); }, [pathname]);
  useEffect(() => {
    if (!sheet) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setSheet(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [sheet]);

  const add = (to) => {
    setSheet(false);
    if (casual) {
      navigate(to);
      return;
    }
    navigate(`${to}?new=1`);
    if (pathname === to) onForce(); // already on that page: start it fresh so its form opens
  };

  const switchToNormal = () => {
    setMode('normal');
    navigate('/');
  };

  return (
    <>
      <nav className="lg:hidden no-print fixed bottom-0 inset-x-0 z-20 bg-ink-900 border-t border-white/10" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} data-bottom-bar="1">
        {casual ? (
        <div className="h-16 flex items-center justify-around px-2" data-casual-bar="1">
          <NavLink to="/casuals?tab=workers" className={tab(pathname.startsWith('/casuals') && !search.includes('tab=sites'))}><Users size={20} /><span>Casuals</span></NavLink>
          <NavLink to="/casuals?tab=sites" className={tab(pathname === '/casuals' && search.includes('tab=sites'))}><BarChart3 size={20} /><span>By site</span></NavLink>
          <button
            type="button"
            onClick={() => setSheet((s) => !s)}
            className="-mt-7 w-14 h-14 rounded-full bg-amber-500 text-white shadow-lg flex items-center justify-center"
            aria-label="Add work, pay a casual or add a casual"
            aria-expanded={sheet}
            data-bottom-add="1"
          >
            {sheet ? <X size={26} /> : <Plus size={26} />}
          </button>
          <button type="button" onClick={switchToNormal} className={tab(false)} data-bottom-normal="1"><ArrowLeftRight size={20} /><span>Normal</span></button>
          <button type="button" onClick={onMore} className={tab(false)} data-bottom-more="1"><Menu size={20} /><span>More</span></button>
        </div>
        ) : (
        <div className="h-16 flex items-center justify-around px-2">
          <NavLink to="/" end className={tab(pathname === '/')}><Home size={20} /><span>Home</span></NavLink>
          <NavLink to="/ledger" className={tab(inList(MONEY, pathname))}><Wallet size={20} /><span>Money</span></NavLink>
          <button
            type="button"
            onClick={() => setSheet((s) => !s)}
            className="-mt-7 w-14 h-14 rounded-full bg-brand-500 text-white shadow-lg flex items-center justify-center"
            aria-label="Add a visit, payment or expense"
            aria-expanded={sheet}
            data-bottom-add="1"
          >
            {sheet ? <X size={26} /> : <Plus size={26} />}
          </button>
          <NavLink to="/reports" className={tab(inList(REPORTS, pathname))}><BarChart3 size={20} /><span>Reports</span></NavLink>
          <button type="button" onClick={onMore} className={tab(false)} data-bottom-more="1"><Menu size={20} /><span>More</span></button>
        </div>
        )}
      </nav>

      {sheet && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 lg:hidden no-print" onClick={() => setSheet(false)} data-add-overlay="1" />
          <div className="fixed z-50 inset-x-3 bottom-24 lg:hidden no-print card p-2 space-y-1" data-add-sheet="1">
            {(casual ? CASUAL_ADD : ADD).map(({ to, label, hint, Icon }) => (
              <button key={to} type="button" onClick={() => add(to)} className="w-full flex items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-slate-50" data-add-action={to}>
                <Icon size={20} className="text-brand-600 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold text-ink-900">{label}</span>
                  <span className="block text-xs text-slate-500">{hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}