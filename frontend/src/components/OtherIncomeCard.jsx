import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import OtherIncomeForm from './OtherIncomeForm.jsx';
import { todayNairobi } from '../utils/dates.js';
import { formatKES, formatDate } from '../utils/format.js';

const KEY = 'wt_show_income';
const readOn = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };

// Dashboard card for other income. Off by default; when off it only shows the switch and loads nothing.
export default function OtherIncomeCard() {
  const [on, setOn] = useState(readOn());
  const [items, setItems] = useState([]);
  const [formOpen, setFormOpen] = useState(false);

  const load = () => { api.get('/income').then((res) => setItems(res.data)).catch(() => {}); };
  useEffect(() => { if (on) load(); }, [on]);

  const toggle = (v) => {
    setOn(v);
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* ignore */ }
  };

  const switchEl = (
    <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
      <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} data-income-switch="1" />
      Show other income
    </label>
  );

  if (!on) return <div className="card py-2 flex items-center justify-between" data-income-card="off">{switchEl}</div>;

  const now = todayNairobi();
  const day = (e) => String(e.date || '').slice(0, 10);
  const sum = (list) => list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const month = sum(items.filter((e) => day(e).slice(0, 7) === now.slice(0, 7)));
  const year = sum(items.filter((e) => day(e).slice(0, 4) === now.slice(0, 4)));

  return (
    <div className="card space-y-3" data-income-card="on">
      <div className="flex items-center justify-between gap-2">
        <div className="font-semibold text-ink-900">Other income</div>
        {switchEl}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><div className="text-[11px] font-semibold text-slate-400 uppercase">This month</div><div className="text-xl font-bold text-green-700">{formatKES(month)}</div></div>
        <div><div className="text-[11px] font-semibold text-slate-400 uppercase">This year</div><div className="text-xl font-bold text-green-700">{formatKES(year)}</div></div>
      </div>
      {items.slice(0, 3).map((e) => (
        <div key={e._id} className="flex justify-between text-sm text-slate-600">
          <span>{formatDate(e.date)} - {e.source}{e.description ? `: ${e.description}` : ''}</span>
          <span className="font-medium text-ink-900">{formatKES(e.amount)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button onClick={() => setFormOpen(true)} className="text-brand-600 text-xs font-medium">+ Add</button>
        <Link to="/income" className="text-brand-600 text-xs font-medium">See all</Link>
      </div>
      <OtherIncomeForm open={formOpen} onClose={() => setFormOpen(false)} entry={null} onSaved={load} />
    </div>
  );
}