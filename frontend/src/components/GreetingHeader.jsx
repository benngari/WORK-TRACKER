import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext.jsx';
import { formatKES } from '../utils/format.js';

// Kenya is UTC+3, whatever the phone's own clock says
const kenyaHour = () => Number(new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(11, 13));

function greeting() {
  const h = kenyaHour();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Top of the Dashboard: a greeting, today's date and visit count, and one line on what needs attention.
export default function GreetingHeader() {
  const { user } = useAuth();
  const [visits, setVisits] = useState(null);
  const [overdue, setOverdue] = useState(null);

  useEffect(() => {
    api.get('/profit/today').then((res) => setVisits(res.data.visitsCount)).catch(() => {});
    api.get('/reports/overdue-summary').then((res) => setOverdue(res.data)).catch(() => {});
  }, []);

  const first = String((user && user.name) || '').trim().split(/\s+/)[0];
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });

  return (
    <div className="space-y-1" data-greeting="1">
      <div className="text-xl font-bold text-ink-900" data-greeting-line="1">{greeting()}{first ? `, ${first}` : ''}</div>
      <div className="text-sm text-slate-500">
        {date}
        {visits !== null && <span data-greeting-visits="1"> &middot; {visits === 0 ? 'no visits today' : `${visits} ${visits === 1 ? 'visit' : 'visits'} today`}</span>}
      </div>
      {overdue && (
        <div className="pt-1" data-greeting-status="1">
          {overdue.count > 0 ? (
            <Link to="/outstanding" className="inline-block text-xs font-semibold rounded-full bg-red-50 text-red-700 px-2.5 py-1">
              {overdue.count} {overdue.count === 1 ? 'balance' : 'balances'} overdue &middot; {formatKES(overdue.totalAmount)}
            </Link>
          ) : (
            <span className="inline-block text-xs font-semibold rounded-full bg-green-50 text-green-700 px-2.5 py-1">No balances overdue</span>
          )}
        </div>
      )}
    </div>
  );
}