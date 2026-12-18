import { formatKES } from '../utils/format.js';

// One bar for the period: how much of the work you expected has become cash, and how much is still waiting.
export default function MoneyFlowStrip({ cards, label }) {
  const expected = Number(cards && cards.totalExpected) || 0;
  const paid = Number(cards && cards.totalPaid) || 0;
  const outstanding = Number(cards && cards.totalOutstanding) || 0;

  if (expected <= 0) {
    return (
      <div className="card text-sm text-slate-400" data-money-flow="1">
        No work recorded for {String(label || 'this period').toLowerCase()} yet.
      </div>
    );
  }
  const paidPct = Math.min(100, (paid / expected) * 100);
  const waitingPct = Math.max(0, Math.min(100 - paidPct, (outstanding / expected) * 100));

  return (
    <div className="card space-y-2" data-money-flow="1">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-ink-900 text-sm">Money flow - {label}</div>
        <div className="text-xs font-semibold text-brand-600" data-money-flow-pct="1">{Math.round(paidPct)}% turned into cash</div>
      </div>
      <div className="flex h-4 w-full rounded-full overflow-hidden bg-slate-100" role="img" aria-label={`${Math.round(paidPct)} percent paid`}>
        <div className="bg-brand-600 h-full" style={{ width: `${paidPct}%` }} data-money-flow-paid="1" />
        <div className="bg-amber-400 h-full" style={{ width: `${waitingPct}%` }} data-money-flow-waiting="1" />
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div><div className="text-slate-400 uppercase tracking-wide text-[10px] font-semibold">Expected</div><div className="font-bold text-ink-900 text-sm">{formatKES(expected)}</div></div>
        <div><div className="text-slate-400 uppercase tracking-wide text-[10px] font-semibold">Paid</div><div className="font-bold text-brand-600 text-sm">{formatKES(paid)}</div></div>
        <div><div className="text-slate-400 uppercase tracking-wide text-[10px] font-semibold">Outstanding</div><div className="font-bold text-amber-600 text-sm">{formatKES(outstanding)}</div></div>
      </div>
    </div>
  );
}