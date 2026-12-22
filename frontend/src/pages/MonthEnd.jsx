import { useEffect, useMemo, useState } from 'react';
import { FileDown, Copy } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES } from '../utils/format.js';
import { todayNairobi } from '../utils/dates.js';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const labelOf = (key) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
const lastDay = (key) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).toISOString().slice(0, 10);

// Month-end in one tap: your earnings for the month and a statement for every client who still owes you, in one PDF.
export default function MonthEnd() {
  const { user } = useAuth();
  const toast = useToast();
  const [months, setMonths] = useState([]);
  const [month, setMonth] = useState('');
  const [rows, setRows] = useState(null);
  const [casualCost, setCasualCost] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/profit?months=24').then((res) => {
      const list = res.data.months || [];
      setMonths(list);
      // in the first days of a month people usually close the month before
      const today = todayNairobi();
      const pick = Number(today.slice(8)) <= 5 && list[1] ? list[1].month : list[0] && list[0].month;
      setMonth(pick || '');
    }).catch(() => setMonths([]));
    api.get('/reports/ledger').then((res) => setRows(res.data)).catch(() => setRows([]));
  }, []);

  useEffect(() => {
    if (!month) return;
    setCasualCost(0);
    api.get(`/casuals/report?from=${month}-01&to=${lastDay(month)}`).then((res) => setCasualCost((res.data.totals && res.data.totals.cost) || 0)).catch(() => {});
  }, [month]);

  const summary = months.find((m) => m.month === month);

  // every client with an unpaid balance or unpaid materials
  const clients = useMemo(() => {
    const by = {};
    (rows || []).forEach((r) => {
      if (!((r.balance || 0) > 0 || (r.materialsBalance || 0) > 0)) return;
      const key = r.client || 'No client';
      if (!by[key]) by[key] = { name: key, rows: [], totals: { count: 0, expected: 0, paid: 0, balance: 0, materials: 0 } };
      by[key].rows.push(r);
      const t = by[key].totals;
      t.count += 1;
      t.expected += r.expected || 0;
      t.paid += r.paid || 0;
      t.balance += r.balance || 0;
      t.materials += r.materialsBalance || 0;
    });
    return Object.values(by)
      .map((c) => ({ ...c, rows: c.rows.sort((a, b) => new Date(a.jobDate) - new Date(b.jobDate)) }))
      .sort((a, b) => b.totals.balance + b.totals.materials - (a.totals.balance + a.totals.materials));
  }, [rows]);

  const totalDue = clients.reduce((s, c) => s + c.totals.balance + c.totals.materials, 0);

  const download = async () => {
    if (!summary) return;
    setBusy(true);
    try {
      const { buildMonthEndPdf } = await import('../utils/monthEndPdf.js');
      const doc = await buildMonthEndPdf({ monthLabel: labelOf(month), summary, clients, casualCost, preparedBy: user && user.name });
      doc.save(`month-end-${month}.pdf`);
    } catch (err) {
      toast.error('Could not make the PDF');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!summary) return;
    const lines = [
      `Month-end ${labelOf(month)}`,
      `Job payments received: ${formatKES(summary.jobIncome)}`,
      summary.otherIncome ? `Other income: ${formatKES(summary.otherIncome)}` : null,
      `Expenses: ${formatKES(summary.expenses)}`,
      `What I kept: ${formatKES(summary.kept)}`,
      '',
      clients.length ? 'Still owed to me:' : 'Nobody owes me anything.',
      ...clients.map((c) => `${c.name}: ${formatKES(c.totals.balance + c.totals.materials)}`),
      clients.length ? `Total: ${formatKES(totalDue)}` : null,
    ].filter((l) => l !== null);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Summary copied');
    } catch (e) {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="space-y-4" data-month-end="1">
      <div className="text-sm text-slate-500">One PDF for the month: what you earned, then a statement for every client who still owes you.</div>

      <div className="flex flex-wrap items-center gap-3">
        <select className="input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} data-month-select="1">
          {months.map((m) => <option key={m.month} value={m.month}>{labelOf(m.month)}</option>)}
        </select>
        <button onClick={download} disabled={busy || !summary || rows === null} className="btn-primary flex items-center gap-1.5" data-month-download="1">
          <FileDown size={16} /> {busy ? 'Making PDF...' : 'Download month-end PDF'}
        </button>
        <button onClick={copy} disabled={!summary} className="btn-secondary flex items-center gap-1.5"><Copy size={15} /> Copy summary</button>
      </div>

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3" data-month-summary="1">
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Job payments</div><div className="text-lg font-bold text-brand-600">{formatKES(summary.jobIncome)}</div></div>
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Other income</div><div className="text-lg font-bold text-ink-900">{formatKES(summary.otherIncome)}</div></div>
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Expenses</div><div className="text-lg font-bold text-ink-900">{formatKES(summary.expenses)}</div></div>
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Net fares</div><div className="text-lg font-bold text-ink-900">{formatKES(summary.netFares)}</div></div>
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">What I kept</div><div className="text-lg font-bold text-green-700" data-month-kept="1">{formatKES(summary.kept)}</div></div>
          <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Visits</div><div className="text-lg font-bold text-ink-900">{summary.visits}</div></div>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <div className="px-4 py-3 font-semibold text-ink-900 text-sm border-b border-slate-100">Clients who still owe you ({clients.length})</div>
        {rows === null ? (
          <div className="p-4 text-sm text-slate-400">Loading...</div>
        ) : clients.length === 0 ? (
          <div className="p-4 text-sm text-slate-400">Nobody owes you anything right now. The PDF will have the month summary only.</div>
        ) : (
          <>
            {clients.map((c) => (
              <div key={c.name} className="flex items-center justify-between px-4 py-2.5 border-b border-slate-50 last:border-0 text-sm" data-month-client={c.name}>
                <span className="text-ink-900 font-medium">{c.name} <span className="text-xs text-slate-400">({c.totals.count} {c.totals.count === 1 ? 'job' : 'jobs'})</span></span>
                <span className="font-bold text-amber-600">{formatKES(c.totals.balance + c.totals.materials)}</span>
              </div>
            ))}
            <div className="flex justify-between px-4 py-3 bg-slate-50 font-bold text-ink-900 text-sm" data-month-total="1"><span>Total owed to you</span><span>{formatKES(totalDue)}</span></div>
          </>
        )}
      </div>
      {casualCost > 0 && <div className="text-xs text-slate-400">Casual labour recorded in {labelOf(month)}: {formatKES(casualCost)} (shown in the PDF, not deducted from "What I kept").</div>}
    </div>
  );
}