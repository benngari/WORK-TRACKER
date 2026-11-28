import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext.jsx';
import { todayNairobi } from '../utils/dates.js';
import { formatKES, formatDate } from '../utils/format.js';

function Card({ title, value, tone }) {
  return (
    <div className="card">
      <div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">{title}</div>
      <div className={`text-xl font-bold ${tone || 'text-ink-900'}`}>{value}</div>
    </div>
  );
}

// One screen for closing the day: visits done, fares and expenses spent, money received.
export default function EndOfDay() {
  const toast = useToast();
  const [date, setDate] = useState(todayNairobi());
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/profit/today?date=${date}`).then((res) => setD(res.data)).finally(() => setLoading(false));
  }, [date]);

  const summaryText = () =>
    [
      `End of day - ${formatDate(date)}`,
      `Visits: ${d.visitsCount} (${formatKES(d.earned)} earned)`,
      `Fares spent: ${formatKES(d.faresSpent)}`,
      `Expenses: ${formatKES(d.expensesTotal)}`,
      `Received: ${formatKES(d.receivedTotal)}`,
      `Other income: ${formatKES(d.otherIncomeTotal)}`,
      `Net cash for the day: ${formatKES(d.net)}`,
    ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText());
      toast.success('Summary copied');
    } catch (e) {
      toast.error('Could not copy - select the numbers instead');
    }
  };

  return (
    <div className="space-y-4" data-eod-page="1">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label">Day</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value || todayNairobi())} />
        </div>
        {d && (
          <button onClick={copy} className="btn-secondary flex items-center gap-1.5 ml-auto" data-eod-copy="1">
            <Copy size={15} /> Copy summary
          </button>
        )}
      </div>

      {loading || !d ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card title="Visits done" value={d.visitsCount} />
            <Card title="Fares spent" value={formatKES(d.faresSpent)} tone="text-red-600" />
            <Card title="Money received" value={formatKES(d.receivedTotal + d.otherIncomeTotal)} tone="text-green-700" />
            <Card title="Net for the day" value={formatKES(d.net)} tone={d.net < 0 ? 'text-red-600' : 'text-ink-900'} />
          </div>

          <div className="card space-y-1" data-eod-visits="1">
            <div className="font-semibold text-ink-900 text-sm mb-1">Visits ({formatKES(d.earned)} earned)</div>
            {d.visits.length === 0 && <div className="text-sm text-slate-400">No visits recorded for this day.</div>}
            {d.visits.map((v, i) => (
              <div key={i} className="flex justify-between gap-3 text-sm text-slate-600">
                <span>{v.client} - {v.site}{v.jobCardRef ? ` (${v.jobCardRef})` : ''}</span>
                <span>{formatKES(v.rate)}{v.fare > 0 ? ` | fare ${formatKES(v.fare)}` : ''}</span>
              </div>
            ))}
          </div>

          <div className="card space-y-1" data-eod-money="1">
            <div className="font-semibold text-ink-900 text-sm mb-1">Money received</div>
            {d.received.length + d.otherIncome.length === 0 && <div className="text-sm text-slate-400">Nothing received on this day.</div>}
            {d.received.map((r, i) => (
              <div key={`p${i}`} className="flex justify-between gap-3 text-sm text-slate-600">
                <span>{r.method}{r.reference ? ` ${r.reference}` : ''}{r.sender ? ` - ${r.sender}` : ''}</span>
                <span className="text-green-700">{formatKES(r.amount)}</span>
              </div>
            ))}
            {d.otherIncome.map((r, i) => (
              <div key={`o${i}`} className="flex justify-between gap-3 text-sm text-slate-600">
                <span>Other income - {r.source}{r.description ? `: ${r.description}` : ''}</span>
                <span className="text-green-700">{formatKES(r.amount)}</span>
              </div>
            ))}
          </div>

          {d.expenses.length > 0 && (
            <div className="card space-y-1" data-eod-expenses="1">
              <div className="font-semibold text-ink-900 text-sm mb-1">Expenses</div>
              {d.expenses.map((e, i) => (
                <div key={i} className="flex justify-between gap-3 text-sm text-slate-600">
                  <span>{e.description || e.category}</span>
                  <span className="text-red-600">{formatKES(e.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}