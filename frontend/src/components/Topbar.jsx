import { useEffect, useState } from 'react';
import { Menu, Search, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/axios';
import ThemeToggle from './ThemeToggle.jsx';
import HideAmountsButton from './HideAmounts.jsx';
import SyncStatus from './SyncStatus.jsx';

export default function Topbar({ title, onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);

  // search as you type (waits 300 ms after you stop typing)
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get('/search', { params: { q } });
        setResults(data);
      } catch (e) {
        // ignore - pressing Enter still searches
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    try {
      const { data } = await api.get('/search', { params: { q } });
      setResults(data);
    } finally {
      setSearching(false);
    }
  };

  return (
    <header className="no-print bg-white border-b border-slate-100 sticky top-0 z-20">
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between px-4 lg:px-6 py-3 gap-4">
        <div className="flex items-center gap-3">
          <button className="lg:hidden text-slate-500" onClick={onMenuClick}>
            <Menu size={22} />
          </button>
          <h1 className="text-lg font-semibold text-ink-900">{title}</h1>
        </div>

        <div className={`${mobileSearch ? 'order-last basis-full block' : 'hidden'} sm:order-none sm:basis-auto sm:block flex-1 max-w-md relative`} data-search-box="1">
          <form onSubmit={handleSearch} className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                if (!e.target.value) setResults(null);
              }}
              placeholder="Search clients, jobs, payments, expenses, amounts..."
              autoFocus={mobileSearch}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </form>
          {results && (
            <div className="absolute mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-96 overflow-y-auto z-30">
              <SearchResults results={results} onSelect={() => { setResults(null); setMobileSearch(false); }} navigate={navigate} />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button type="button" className="sm:hidden text-slate-500" onClick={() => setMobileSearch((v) => !v)} aria-label="Search" data-mobile-search="1">
            <Search size={19} />
          </button>
          <SyncStatus />
          <HideAmountsButton />
          <ThemeToggle />
          <div className="text-sm text-right hidden sm:block">
            <div className="font-medium text-ink-900">{user?.name}</div>
            <div className="text-xs text-slate-400">{user?.email}</div>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="text-slate-400 hover:text-red-500 transition-colors"
            title="Logout"
          >
            <LogOut size={19} />
          </button>
        </div>
      </div>
    </header>
  );
}

function SearchResults({ results, onSelect, navigate }) {
  const { clients, sites, jobs, mpesa, expenses, income, payments } = results;
  const empty = !clients?.length && !sites?.length && !jobs?.length && !mpesa?.length && !expenses?.length && !income?.length && !payments?.length;
  if (empty) return <div className="p-4 text-sm text-slate-400">No matches found.</div>;

  return (
    <div className="text-sm">
      {jobs?.length > 0 && (
        <Section title="Jobs">
          {jobs.map((j) => (
            <Item
              key={j._id}
              label={`${j.client?.name || ''} - ${j.jobCardRef || j.jobType || 'Job'}`}
              onClick={() => {
                navigate(`/jobs/${j._id}`);
                onSelect();
              }}
            />
          ))}
        </Section>
      )}
      {clients?.length > 0 && (
        <Section title="Clients">
          {clients.map((c) => (
            <Item key={c._id} label={c.name} onClick={() => { navigate('/clients'); onSelect(); }} />
          ))}
        </Section>
      )}
      {sites?.length > 0 && (
        <Section title="Sites">
          {sites.map((s) => (
            <Item
              key={s._id}
              label={s.siteType === 'Bank' ? `${s.bankName} - ${s.branch}` : s.siteName}
              onClick={() => { navigate('/sites'); onSelect(); }}
            />
          ))}
        </Section>
      )}
      {expenses?.length > 0 && (
        <Section title="Expenses">
          {expenses.map((e) => (
            <Item key={e._id} label={`${e.description || e.category} - KES ${e.amount}`} onClick={() => { navigate(e.job ? `/jobs/${e.job}` : '/expenses'); onSelect(); }} />
          ))}
        </Section>
      )}
      {payments?.length > 0 && (
        <Section title="Payments">
          {payments.map((p) => (
            <Item key={p._id} label={`${p.reference || p.method} - KES ${p.amount}`} onClick={() => { navigate('/ledger'); onSelect(); }} />
          ))}
        </Section>
      )}
      {income?.length > 0 && (
        <Section title="Other income">
          {income.map((i) => (
            <Item key={i._id} label={`${i.source}${i.description ? `: ${i.description}` : ''} - KES ${i.amount}`} onClick={() => { navigate('/income'); onSelect(); }} />
          ))}
        </Section>
      )}
      {mpesa?.length > 0 && (
        <Section title="M-PESA">
          {mpesa.map((m) => (
            <Item
              key={m._id}
              label={`${m.transactionCode || 'N/A'} - KES ${m.amount}`}
              onClick={() => { navigate('/mpesa'); onSelect(); }}
            />
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="border-b border-slate-100 last:border-0">
      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{title}</div>
      {children}
    </div>
  );
}

function Item({ label, onClick }) {
  return (
    <button onClick={onClick} className="w-full text-left px-3 py-2 hover:bg-slate-50 text-ink-800">
      {label}
    </button>
  );
}