import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

// Small Dashboard strip: today in one line, with a link to close the day.
export default function EndOfDayCard() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.get('/profit/today').then((res) => setD(res.data)).catch(() => {});
  }, []);
  if (!d) return null;
  return (
    <div className="card py-3 flex flex-wrap items-center justify-between gap-2" data-eod-card="1">
      <div className="text-sm text-slate-600">
        Today: <b className="text-ink-900">{d.visitsCount}</b> visit(s) | fares <b className="text-ink-900">{formatKES(d.faresSpent)}</b> | received{' '}
        <b className="text-green-700">{formatKES(d.receivedTotal + d.otherIncomeTotal)}</b>
      </div>
      <Link to="/today" className="text-brand-600 text-xs font-medium">End of day</Link>
    </div>
  );
}