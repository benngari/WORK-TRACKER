import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

const SPEED_CLS = {
  Fast: 'bg-green-50 text-green-700',
  Normal: 'bg-blue-50 text-blue-700',
  Slow: 'bg-red-50 text-red-700',
  'Not enough data': 'bg-slate-100 text-slate-500',
};

// Which sites and clients are worth the trip, and which clients pay slowly.
export default function Rankings() {
  const [by, setBy] = useState('sites');
  const [months, setMonths] = useState(0);
  const [data, setData] = useState({ sites: [], clients: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/profit/ranking?months=${months}`).then((res) => setData(res.data)).finally(() => setLoading(false));
  }, [months]);

  const rows = data[by] || [];
  const ranked = rows.filter((r) => r.perVisit !== null);

  return (
    <div className="space-y-4" data-ranking-page="1">
      <div className="text-sm text-slate-500">
        What each visit leaves you after fares and expenses you did not get back. Work earned minus fares and expenses, divided by visits.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2">
          {['sites', 'clients'].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setBy(k)}
              data-ranking-tab={k}
              className={`px-4 py-2 rounded-lg text-sm font-medium border ${by === k ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              {k === 'sites' ? 'Sites' : 'Clients'}
            </button>
          ))}
        </div>
        <select className="input w-auto" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          <option value={0}>All time</option>
          <option value={12}>Last 12 months</option>
          <option value={6}>Last 6 months</option>
          <option value={3}>Last 3 months</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : rows.length === 0 ? (
        <div className="card text-center py-8 text-slate-400">Nothing to rank yet.</div>
      ) : (
        <div className="space-y-2">
          {rows.map((r, i) => {
            const rank = r.perVisit === null ? null : ranked.indexOf(r) + 1;
            const low = ranked.length >= 4 && rank > ranked.length - Math.max(1, Math.floor(ranked.length / 4));
            return (
              <div key={r.key} className="card space-y-2" data-ranking-row={r.name}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">{rank || '-'}</div>
                    <div>
                      <div className="font-medium text-ink-900">{r.name}</div>
                      <div className="text-xs text-slate-400">{r.visits} visit(s) in {r.jobs} job(s)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400 uppercase">Per visit</div>
                    <div className={`text-lg font-bold ${r.perVisit === null ? 'text-slate-400' : r.perVisit < 0 ? 'text-red-600' : low ? 'text-amber-600' : 'text-green-700'}`}>
                      {r.perVisit === null ? '-' : formatKES(r.perVisit)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Earned: <b className="text-ink-900">{formatKES(r.earned)}</b></span>
                  <span>Fares lost: <b className="text-ink-900">{formatKES(r.netFares)}</b></span>
                  <span>Expenses lost: <b className="text-ink-900">{formatKES(r.netExpenses)}</b></span>
                  <span>Kept: <b className="text-ink-900">{formatKES(r.kept)}</b></span>
                </div>
                {low && <div className="text-xs text-amber-700" data-low-note="1">Among your lowest per visit - check whether the trip is worth it.</div>}
                {by === 'clients' && (
                  <div className="flex flex-wrap items-center gap-2 text-xs" data-speed-row="1">
                    <span className={`badge ${SPEED_CLS[r.speed] || SPEED_CLS['Not enough data']}`}>{r.speed}</span>
                    <span className="text-slate-500">
                      {r.avgDaysToPay === null ? 'No fully paid jobs yet' : `Pays in about ${r.avgDaysToPay} day(s) after the last visit (${r.paidJobs} paid job(s))`}
                    </span>
                    {r.waitingJobs > 0 && <span className="text-amber-700">{r.waitingJobs} waiting, oldest {r.oldestWaitingDays} day(s)</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}