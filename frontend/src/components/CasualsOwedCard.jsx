import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatKES } from '../utils/format.js';

// On At a Glance: how much you owe your casuals, and who is waiting longest to be paid.
export default function CasualsOwedCard() {
  const [list, setList] = useState(null);
  useEffect(() => {
    api.get('/casuals').then((res) => setList(res.data)).catch(() => setList([]));
  }, []);
  if (!list || list.length === 0) return null;
  const owing = list.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance);
  const total = owing.reduce((s, c) => s + c.balance, 0);
  return (
    <div className="card space-y-2" data-casuals-card="1">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-ink-900 text-sm">Owed to casuals</div>
        <Link to="/casuals" className="text-xs font-medium text-brand-600">Open</Link>
      </div>
      <div className={`text-xl font-bold ${total > 0 ? 'text-red-600' : 'text-green-700'}`}>{total > 0 ? formatKES(total) : 'All casuals are paid'}</div>
      {owing.slice(0, 3).map((c) => (
        <Link key={c._id} to={`/casuals/${c._id}`} className="flex justify-between text-sm text-slate-600">
          <span>{c.name}</span>
          <span className="font-medium text-ink-900">{formatKES(c.balance)}</span>
        </Link>
      ))}
    </div>
  );
}