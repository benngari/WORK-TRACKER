import { useEffect, useState } from 'react';
import api from '../api/axios';
import GoalCard from '../components/GoalCard.jsx';
import { formatKES } from '../utils/format.js';

const label = (key) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function Line({ name, value, minus, strong }) {
  return (
    <div className={`flex justify-between py-1 text-sm ${strong ? 'font-semibold text-ink-900 border-t border-slate-100 mt-1 pt-2' : 'text-slate-600'}`}>
      <span>{minus ? '- ' : ''}{name}</span>
      <span>{formatKES(value)}</span>
    </div>
  );
}

// One screen: what came in, what went out, and what you actually kept - month by month.
export default function MonthlyProfit() {
  const [count, setCount] = useState(12);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/profit?months=${count}`)
      .then((res) => {
        setRows(res.data.months);
        setOpen((o) => o || (res.data.months[0] && res.data.months[0].month) || null);
      })
      .finally(() => setLoading(false));
  }, [count]);

  const totalKept = rows.reduce((s, r) => s + r.kept, 0);
  const active = rows.filter((r) => r.visits > 0 || r.jobIncome > 0 || r.otherIncome > 0 || r.expenses > 0);
  const average = active.length ? Math.round(totalKept / active.length) : 0;

  return (
    <div className="space-y-4" data-profit-page="1">
      <GoalCard />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-500">
          Kept = job payments + other income + expenses refunded - expenses - fares you paid out and were not reimbursed.
        </div>
        <select className="input w-auto" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          <option value={6}>Last 6 months</option>
          <option value={12}>Last 12 months</option>
          <option value={24}>Last 24 months</option>
        </select>
      </div>

      {!loading && (
        <div className="grid grid-cols-2 gap-4">
          <div className="card">
            <div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Kept in these months</div>
            <div className={`text-2xl font-bold ${totalKept < 0 ? 'text-red-600' : 'text-green-700'}`}>{formatKES(totalKept)}</div>
          </div>
          <div className="card">
            <div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Average per active month</div>
            <div className="text-2xl font-bold text-ink-900">{formatKES(average)}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.month} className="card p-0 overflow-hidden" data-month={r.month}>
              <button type="button" onClick={() => setOpen(open === r.month ? null : r.month)} className="w-full flex items-center justify-between px-4 py-3 text-left">
                <div>
                  <div className="font-medium text-ink-900">{label(r.month)}</div>
                  <div className="text-xs text-slate-400">{r.visits} visit(s)</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 uppercase">You kept</div>
                  <div className={`text-lg font-bold ${r.kept < 0 ? 'text-red-600' : 'text-green-700'}`}>{formatKES(r.kept)}</div>
                </div>
              </button>
              {open === r.month && (
                <div className="px-4 pb-3 border-t border-slate-50">
                  <Line name="Job payments received" value={r.jobIncome} />
                  <Line name="Other income" value={r.otherIncome} />
                  <Line name="Expenses refunded to you" value={r.expensesRefunded} />
                  <Line name="Expenses" value={r.expenses} minus />
                  <Line name="Fares spent" value={r.faresSpent} minus />
                  <Line name="Fares reimbursed" value={r.faresReimbursed} />
                  <Line name="You kept" value={r.kept} strong />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}