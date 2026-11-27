import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { todayNairobi } from '../utils/dates.js';
import { formatKES } from '../utils/format.js';

// Progress towards this month's goal: job payments received + other income received this month.
export default function GoalCard() {
  const [target, setTarget] = useState(null);
  const [cur, setCur] = useState(null);

  useEffect(() => {
    api.get('/settings').then((res) => setTarget(Number(res.data.monthlyTarget) || 0)).catch(() => setTarget(0));
    api.get('/profit?months=1').then((res) => setCur(res.data.months[0] || null)).catch(() => {});
  }, []);

  if (target === null || !cur) return null;
  if (!target) {
    return (
      <div className="card py-2 text-xs text-slate-500" data-goal-card="none">
        No monthly goal set. <Link to="/settings" className="text-brand-600 font-medium">Set one</Link>
      </div>
    );
  }

  const got = cur.jobIncome + cur.otherIncome;
  const pct = Math.min(100, Math.round((got / target) * 100));
  const left = Math.max(0, target - got);
  const [y, m, d] = todayNairobi().split('-').map(Number);
  const daysLeft = new Date(y, m, 0).getDate() - d + 1;
  const reached = got >= target;

  return (
    <div className="card space-y-2" data-goal-card="on">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-ink-900">Monthly goal</div>
        <Link to="/settings" className="text-xs text-brand-600 font-medium">Change</Link>
      </div>
      <div className="text-sm text-slate-600">
        {formatKES(got)} of {formatKES(target)} <b className="text-ink-900">({pct}%)</b>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full ${reached ? 'bg-green-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} data-goal-bar="1" />
      </div>
      <div className="text-xs text-slate-500">
        {reached
          ? 'Goal reached this month.'
          : `${formatKES(left)} to go - about ${formatKES(Math.ceil(left / Math.max(1, daysLeft)))} a day for the ${daysLeft} day(s) left.`}
      </div>
    </div>
  );
}