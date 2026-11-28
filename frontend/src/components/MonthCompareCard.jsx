import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

const label = (key) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

// Dashboard: this month so far, beside the whole of last month.
export default function MonthCompareCard() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api.get('/profit?months=2').then((res) => setRows(res.data.months)).catch(() => {});
  }, []);
  if (!rows || rows.length < 2) return null;
  const [now, before] = rows;

  const Line = ({ name, a, b, costs, money = true }) => {
    const diff = a - b;
    const good = costs ? diff <= 0 : diff >= 0;
    return (
      <div className="flex items-center justify-between text-sm" data-compare-line={name}>
        <span className="text-slate-600">{name}</span>
        <span className="text-right">
          <b className="text-ink-900">{money ? formatKES(a) : a}</b>
          <span className="text-xs text-slate-400"> vs {money ? formatKES(b) : b}</span>
          {diff !== 0 && <span className={`text-xs font-medium ml-1 ${good ? 'text-green-700' : 'text-red-600'}`}>{diff > 0 ? '+' : '-'}{money ? formatKES(Math.abs(diff)) : Math.abs(diff)}</span>}
        </span>
      </div>
    );
  };

  return (
    <div className="card space-y-2" data-month-compare="1">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-ink-900 text-sm">{label(now.month)} so far vs {label(before.month)}</div>
        <Link to="/profit" className="text-xs text-brand-600 font-medium">Monthly profit</Link>
      </div>
      <Line name="You kept" a={now.kept} b={before.kept} />
      <Line name="Money earned" a={now.jobIncome + now.otherIncome} b={before.jobIncome + before.otherIncome} />
      <Line name="Expenses" a={now.expenses} b={before.expenses} costs />
      <Line name="Visits" a={now.visits} b={before.visits} money={false} />
    </div>
  );
}