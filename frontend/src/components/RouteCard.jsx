import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation, LocateFixed } from 'lucide-react';
import api from '../api/axios';
import { todayNairobi } from '../utils/dates.js';

const km = (a, b) => {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

// nearest next stop, starting from `from` (your position) or from the first site
function order(stops, from) {
  const left = [...stops];
  const out = [];
  let here = from || left.shift();
  if (!from && here) out.push({ ...here, leg: 0 });
  while (left.length) {
    let best = 0;
    left.forEach((s, i) => { if (km(here, s) < km(here, left[best])) best = i; });
    const next = left.splice(best, 1)[0];
    out.push({ ...next, leg: km(here, next) });
    here = next;
  }
  return out;
}

// The sites of one day (default today) in the order that keeps the driving short, with a Google Maps button.
export default function RouteCard() {
  const [date, setDate] = useState(todayNairobi());
  const [d, setD] = useState(null);
  const [me, setMe] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setD(null);
    api.get(`/profit/route?date=${date}`).then((res) => setD(res.data)).catch(() => setD({ stops: [], missing: [] }));
  }, [date]);

  const locate = () => {
    setMsg('');
    if (!navigator.geolocation) { setMsg('This phone cannot share its location here.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setMe({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setMsg('Location was not allowed - the route starts from the first site.'),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  if (!d) return <div className="card text-sm text-slate-400" data-route-card="1">Loading route...</div>;
  const ordered = order(d.stops, me);
  const total = ordered.reduce((s, x) => s + x.leg, 0);
  const pts = ordered.slice(0, 10);
  const link = pts.length
    ? (() => {
        const p = (x) => `${x.lat},${x.lng}`;
        const origin = me ? p(me) : p(pts[0]);
        const rest = me ? pts : pts.slice(1);
        if (!rest.length) return `https://www.google.com/maps/search/?api=1&query=${origin}`;
        const dest = p(rest[rest.length - 1]);
        const via = rest.slice(0, -1).map(p).join('|');
        return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${via ? `&waypoints=${encodeURIComponent(via)}` : ''}&travelmode=driving`;
      })()
    : null;

  return (
    <div className="card space-y-3" data-route-card="1">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="font-semibold text-ink-900 text-sm">Today's route</div>
        <input type="date" className="input !w-auto !py-1 text-sm" value={date} onChange={(e) => setDate(e.target.value || todayNairobi())} />
      </div>
      {ordered.length === 0 && <div className="text-sm text-slate-400">No sites with a map position for this day.</div>}
      {ordered.length > 0 && (
        <ol className="space-y-1.5">
          {ordered.map((s, i) => (
            <li key={s.id} className="flex items-start gap-2 text-sm" data-route-stop={i + 1}>
              <span className="w-5 h-5 shrink-0 rounded-full bg-brand-600 text-white text-[11px] flex items-center justify-center mt-0.5">{i + 1}</span>
              <span className="flex-1">
                <span className="text-ink-900 font-medium">{s.name}</span>
                {s.client && <span className="text-xs text-slate-400"> - {s.client}</span>}
              </span>
              {(i > 0 || me) && <span className="text-xs text-slate-500 whitespace-nowrap">{s.leg.toFixed(1)} km</span>}
            </li>
          ))}
        </ol>
      )}
      {ordered.length > 1 && <div className="text-xs text-slate-500">About {total.toFixed(1)} km in a straight line (roads will be longer).</div>}
      {ordered.length > 10 && <div className="text-xs text-amber-600">Google Maps takes 10 stops - the link has the first 10.</div>}
      {d.missing.length > 0 && (
        <div className="text-xs text-slate-500">
          No map position yet: {d.missing.map((s) => s.name).join(', ')}. <Link to="/sites" className="text-brand-600 font-medium">Add it on Sites</Link>
        </div>
      )}
      {msg && <div className="text-xs text-amber-600">{msg}</div>}
      <div className="flex flex-wrap gap-2">
        {link && (
          <a href={link} target="_blank" rel="noreferrer" className="btn-primary flex items-center gap-1.5" data-route-open="1">
            <Navigation size={15} /> Open in Google Maps
          </a>
        )}
        {ordered.length > 0 && (
          <button onClick={locate} className="btn-secondary flex items-center gap-1.5" data-route-locate="1">
            <LocateFixed size={15} /> {me ? 'Start: my location' : 'Start from my location'}
          </button>
        )}
      </div>
    </div>
  );
}