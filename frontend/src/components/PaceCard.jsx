import { useEffect, useState } from 'react';
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

// Money earned this month, day by day, against last month: ahead or behind at the same day.
export default function PaceCard() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.get('/profit/pace').then((res) => setD(res.data)).catch(() => {});
  }, []);
  if (!d) return null;
  const ahead = d.diff >= 0;
  return (
    <div className="card space-y-2" data-pace-card="1">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-ink-900 text-sm">Income pace - day {d.day}</div>
        <span className={`text-xs font-semibold ${ahead ? 'text-green-700' : 'text-red-600'}`}>
          {d.diff === 0 ? 'Level with last month' : `${ahead ? 'Ahead' : 'Behind'} by ${formatKES(Math.abs(d.diff))}`}
        </span>
      </div>
      <div style={{ width: '100%', height: 90 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={d.points} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <Tooltip formatter={(v) => (v === null ? '' : formatKES(v))} labelFormatter={(l) => `Day ${l}`} />
            <Line type="monotone" dataKey="before" name="Last month" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 3" dot={false} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="now" name="This month" stroke="#2563eb" strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>This month: <b className="text-ink-900">{formatKES(d.nowTotal)}</b></span>
        <span>Last month by day {d.day}: <b className="text-ink-900">{formatKES(d.beforeSameDay)}</b></span>
      </div>
    </div>
  );
}