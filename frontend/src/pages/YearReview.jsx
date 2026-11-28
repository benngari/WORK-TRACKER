import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

const monthName = (key) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
const short = (key) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

// "up 12% on 2025" - for costs, up is bad
function Change({ now, before, label, costs }) {
  if (!before) return <div className="text-xs text-slate-400">{now ? `nothing in ${label}` : ''}</div>;
  const pct = Math.round(((now - before) / Math.abs(before)) * 100);
  if (pct === 0) return <div className="text-xs text-slate-400">same as {label}</div>;
  const good = costs ? pct < 0 : pct > 0;
  return (
    <div className={`text-xs font-medium ${good ? 'text-green-700' : 'text-red-600'}`} data-change="1">
      {pct > 0 ? 'Up' : 'Down'} {Math.abs(pct)}% on {label}
    </div>
  );
}

// The year in one screen, set beside the year before.
export default function YearReview() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/profit/year?year=${year}`).then((res) => setD(res.data)).finally(() => setLoading(false));
  }, [year]);

  const years = [thisYear, thisYear - 1, thisYear - 2, thisYear - 3];
  const maxBar = d ? Math.max(1, ...d.months.map((m) => Math.max(m.jobIncome + m.otherIncome, 0))) : 1;

  return (
    <div className="space-y-4" data-year-page="1">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-slate-500">Your year, set beside the year before.</div>
        <select className="input w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {loading || !d ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Total earned</div><div className="text-xl font-bold text-ink-900" data-yr-earned="1">{formatKES(d.totals.earned)}</div><Change now={d.totals.earned} before={d.prev.earned} label={d.prevYear} /></div>
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">You kept</div><div className={`text-xl font-bold ${d.totals.kept < 0 ? 'text-red-600' : 'text-green-700'}`} data-yr-kept="1">{formatKES(d.totals.kept)}</div><Change now={d.totals.kept} before={d.prev.kept} label={d.prevYear} /></div>
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Expenses</div><div className="text-xl font-bold text-ink-900">{formatKES(d.totals.expenses)}</div><Change now={d.totals.expenses} before={d.prev.expenses} label={d.prevYear} costs /></div>
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Visits</div><div className="text-xl font-bold text-ink-900">{d.totals.visits}</div><Change now={d.totals.visits} before={d.prev.visits} label={d.prevYear} /></div>
          </div>

          <div className="card space-y-2" data-yr-highlights="1">
            <div className="font-semibold text-ink-900 text-sm">Highlights</div>
            <div className="text-sm text-slate-600">Busiest month: <b className="text-ink-900">{d.busiestMonth ? `${monthName(d.busiestMonth.month)} (${d.busiestMonth.visits} visits)` : '-'}</b></div>
            <div className="text-sm text-slate-600">Best month for money kept: <b className="text-ink-900">{d.bestMonth ? `${monthName(d.bestMonth.month)} (${formatKES(d.bestMonth.kept)})` : '-'}</b></div>
            <div className="text-sm text-slate-600">Best client: <b className="text-ink-900">{d.bestClient ? `${d.bestClient.name} (${formatKES(d.bestClient.received)} paid to you)` : '-'}</b></div>
            <div className="text-sm text-slate-600">Slowest-paying client: <b className="text-ink-900">{d.slowestClient ? `${d.slowestClient.name} (about ${d.slowestClient.avgDays} days after the last visit, ${d.slowestClient.jobs} job(s))` : '-'}</b></div>
          </div>

          <div className="card space-y-2" data-yr-bars="1">
            <div className="font-semibold text-ink-900 text-sm">Money earned each month</div>
            <div className="flex items-end gap-1.5 h-32">
              {d.months.map((m) => {
                const v = m.jobIncome + m.otherIncome;
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center justify-end h-full" title={`${monthName(m.month)}: ${formatKES(v)}`}>
                    <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.round((v / maxBar) * 100)}%`, minHeight: v > 0 ? 3 : 0 }} />
                  </div>
                );
              })}
            </div>
            <div className="flex gap-1.5">
              {d.months.map((m) => <div key={m.month} className="flex-1 text-center text-[10px] text-slate-400">{short(m.month)}</div>)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}