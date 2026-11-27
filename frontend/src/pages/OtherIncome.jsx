import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/axios';
import OtherIncomeForm, { INCOME_KINDS } from '../components/OtherIncomeForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { todayNairobi } from '../utils/dates.js';
import { formatKES, formatDate } from '../utils/format.js';

// Money that is not from a job (deals, bonuses, gifts, refunds, salary). Never mixed into job totals or reports.
export default function OtherIncome() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');
  const [kind, setKind] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => {
    api.get('/income').then((res) => setItems(res.data)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const now = todayNairobi();
  const day = (e) => String(e.date || '').slice(0, 10);
  const sum = (list) => list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const thisMonth = sum(items.filter((e) => day(e).slice(0, 7) === now.slice(0, 7)));
  const thisYear = sum(items.filter((e) => day(e).slice(0, 4) === now.slice(0, 4)));

  const shown = items.filter((e) => {
    if (kind !== 'all' && e.source !== kind) return false;
    if (period === 'month') return day(e).slice(0, 7) === now.slice(0, 7);
    if (period === 'year') return day(e).slice(0, 4) === now.slice(0, 4);
    return true;
  });
  const byKind = {};
  shown.forEach((e) => { byKind[e.source || 'Other'] = (byKind[e.source || 'Other'] || 0) + e.amount; });

  const remove = async (e) => {
    if (!confirm('Delete this income entry? It can be restored from the Audit Log.')) return;
    try {
      await api.delete(`/income/${e._id}`);
      setItems((list) => list.filter((x) => x._id !== e._id));
      toast.success('Income deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
      load();
    }
  };

  return (
    <div className="space-y-4" data-income-page="1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-500">Money that is not from a job - a deal, bonus, gift, refund or salary. It never changes your job totals or reports.</div>
        <button onClick={() => { setEditing(null); setFormOpen(true); }} className="btn-primary flex items-center gap-1.5">
          <Plus size={16} /> Add Income
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Shown</div><div className="text-xl font-bold text-ink-900">{formatKES(sum(shown))}</div></div>
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">This month</div><div className="text-xl font-bold text-green-700">{formatKES(thisMonth)}</div></div>
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">This year</div><div className="text-xl font-bold text-green-700">{formatKES(thisYear)}</div></div>
      </div>

      <div className="flex flex-wrap gap-2">
        <select className="input w-auto" value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option value="month">This month</option>
          <option value="year">This year</option>
          <option value="all">All</option>
        </select>
        <select className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">All kinds</option>
          {INCOME_KINDS.map((k) => <option key={k}>{k}</option>)}
        </select>
      </div>

      {Object.keys(byKind).length > 1 && (
        <div className="card text-sm flex flex-wrap gap-x-6 gap-y-1">
          {Object.entries(byKind).map(([k, v]) => <span key={k} className="text-slate-600">{k}: <b className="text-ink-900">{formatKES(v)}</b></span>)}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : shown.length === 0 ? (
        <div className="card text-center py-8 text-slate-400">No income recorded for this view.</div>
      ) : (
        <div className="card p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                <th className="py-2.5 px-4">Date</th><th className="py-2.5 px-4">Kind</th><th className="py-2.5 px-4">What it was for</th>
                <th className="py-2.5 px-4">Amount</th><th className="py-2.5 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e._id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(e.date)}</td>
                  <td className="py-2.5 px-4 text-ink-800">{e.source}</td>
                  <td className="py-2.5 px-4 text-slate-600">{e.description || '-'}{e.reference ? ` (${e.reference})` : ''}</td>
                  <td className="py-2.5 px-4 font-medium text-green-700">{formatKES(e.amount)}</td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <button onClick={() => { setEditing(e); setFormOpen(true); }} className="text-slate-400 hover:text-brand-600 mr-3"><Pencil size={15} /></button>
                    <button onClick={() => remove(e)} className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <OtherIncomeForm open={formOpen} onClose={() => setFormOpen(false)} entry={editing} onSaved={load} />
    </div>
  );
}