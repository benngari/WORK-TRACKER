import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, Info } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext.jsx';

const SHOW_FIRST = 6;

// Duplicates and likely mistakes: two visits on one day, an expense entered twice, money on the wrong job and more.
// It only points things out; each item can be marked "this is fine" and then stays hidden.
export default function MistakeChecker() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    api
      .get('/checks')
      .then((res) => setItems(res.data.items || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not run the mistake check'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const fine = async (item) => {
    setItems((list) => list.filter((x) => x.key !== item.key));
    try {
      await api.post('/checks/dismiss', { key: item.key });
    } catch (err) {
      toast.error('Could not save that - it will show again next time');
    }
  };

  const reset = async () => {
    if (!confirm('Show everything you marked as fine again?')) return;
    try {
      await api.post('/checks/reset');
      load();
    } catch (err) {
      toast.error('Could not reset');
    }
  };

  const shown = showAll ? items : items.slice(0, SHOW_FIRST);

  return (
    <div className="space-y-3" data-mistake-checker="1">
      <div className="card flex items-center gap-3">
        <ShieldCheck className={!loading && items.length === 0 && !error ? 'text-green-600' : 'text-amber-500'} />
        <div className="flex-1">
          <div className="font-semibold text-ink-900">
            {loading ? 'Looking for duplicates and mistakes...' : error ? 'Mistake check unavailable' : items.length === 0 ? 'No likely mistakes found' : `${items.length} likely mistake${items.length > 1 ? 's' : ''} to review`}
          </div>
          <div className="text-xs text-slate-400">Double entries, odd dates, and money that may be on the wrong job. Nothing is changed for you.</div>
        </div>
        <button type="button" onClick={load} className="text-xs text-brand-600 font-medium" data-recheck="1">Check again</button>
      </div>

      {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}

      {shown.map((item) => (
        <div key={item.key} className="card space-y-1.5" data-check-item={item.type}>
          <div className="flex items-start gap-2">
            {item.severity === 'warning' ? <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" /> : <Info size={16} className="text-blue-500 mt-0.5 shrink-0" />}
            <div className="flex-1">
              <div className="text-sm font-medium text-ink-900">{item.title}</div>
              <div className="text-sm text-slate-600">{item.detail}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 pl-6">
            {item.links.map((l) => (
              <Link key={l.to} to={l.to} className="text-xs text-brand-600 font-medium">{l.label}</Link>
            ))}
            <button type="button" onClick={() => fine(item)} className="text-xs text-slate-500 font-medium" data-fine="1">This is fine</button>
          </div>
        </div>
      ))}

      {items.length > SHOW_FIRST && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="text-sm text-brand-600 font-medium" data-show-all="1">
          {showAll ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
      {!loading && (
        <div>
          <button type="button" onClick={reset} className="text-xs text-slate-400" data-reset-fine="1">Show items I marked as fine again</button>
        </div>
      )}
    </div>
  );
}