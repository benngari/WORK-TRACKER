import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Wallet, ChevronRight, ChevronDown } from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES, formatDate, siteLabel } from '../utils/format.js';
import { todayNairobi } from '../utils/dates.js';
import { CasualWorkModal, CasualPayModal } from '../components/CasualModals.jsx';

const blank = () => ({ name: '', phone: '', dailyRate: '', notes: '' });

// the from / to dates (YYYY-MM-DD) of each period choice
function rangeFor(period) {
  const t = todayNairobi();
  const y = Number(t.slice(0, 4));
  const m = Number(t.slice(5, 7));
  if (period === 'month') return { from: `${t.slice(0, 7)}-01`, to: t };
  if (period === 'last') {
    return { from: new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10), to: new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10) };
  }
  if (period === 'year') return { from: `${y}-01-01`, to: t };
  return {};
}

// Casual workers you pay: what each earned, what you paid, what you still owe - and what each site cost you in labour.
export default function Casuals() {
  const toast = useToast();
  const [tab, setTab] = useState('workers');
  const [casuals, setCasuals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInactive, setShowInactive] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(blank());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('month');
  const [report, setReport] = useState(null);
  const [open, setOpen] = useState({});
  const [sites, setSites] = useState([]);
  const [workOpen, setWorkOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [params, setParams] = useSearchParams();

  // the phone's + button and menu open the forms with ?new=work|pay|casual, and ?tab=sites|workers picks the tab
  useEffect(() => {
    const t = params.get('tab');
    if (t === 'sites' || t === 'workers') setTab(t);
    const n = params.get('new');
    if (n === 'work') setWorkOpen(true);
    else if (n === 'pay') setPayOpen(true);
    else if (n === 'casual') { setForm(blank()); setError(''); setAddOpen(true); }
    if (n) {
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  }, [params]);

  const load = () => api.get('/casuals').then((res) => setCasuals(res.data)).finally(() => setLoading(false));
  useEffect(() => { load(); api.get('/sites').then((res) => setSites(res.data)).catch(() => {}); }, []);

  useEffect(() => {
    if (tab !== 'sites') return;
    setReport(null);
    const { from, to } = rangeFor(period);
    const q = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join('&');
    api.get(`/casuals/report${q ? `?${q}` : ''}`).then((res) => setReport(res.data)).catch(() => setReport({ rows: [], totals: { days: 0, cost: 0 } }));
  }, [tab, period, tick]);

  const owed = casuals.reduce((s, c) => s + Math.max(0, c.balance), 0);
  const earned = casuals.reduce((s, c) => s + c.earned, 0);
  const paid = casuals.reduce((s, c) => s + c.paid, 0);
  const shown = casuals.filter((c) => showInactive || c.active !== false);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await api.post('/casuals', { ...form, dailyRate: form.dailyRate === '' ? 0 : Number(form.dailyRate) });
      toast.success('Casual added');
      setAddOpen(false);
      setForm(blank());
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add the casual');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4" data-casuals-page="1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-500">People you pay for casual work: what they earned at each site, what you paid, and what you still owe.</div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setWorkOpen(true)} className="btn-primary flex items-center gap-1.5" data-quick-work="1"><Plus size={16} /> Add Work</button>
          <button onClick={() => setPayOpen(true)} className="btn-secondary flex items-center gap-1.5" data-quick-pay="1"><Wallet size={16} /> Pay a Casual</button>
          <button onClick={() => { setForm(blank()); setError(''); setAddOpen(true); }} className="btn-secondary flex items-center gap-1.5" data-casual-add="1">
            <Plus size={16} /> Add Casual
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Earned</div><div className="text-lg font-bold text-ink-900">{formatKES(earned)}</div></div>
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">Paid</div><div className="text-lg font-bold text-green-700">{formatKES(paid)}</div></div>
        <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">You owe</div><div className={`text-lg font-bold ${owed > 0 ? 'text-red-600' : 'text-green-700'}`} data-casuals-owed="1">{formatKES(owed)}</div></div>
      </div>

      <div className="flex gap-2">
        {[['workers', 'Workers'], ['sites', 'Cost by site']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} data-casual-tab={k} className={`px-4 py-1.5 rounded-full text-sm font-medium border ${tab === k ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'workers' && (
        <>
          {casuals.some((c) => c.active === false) && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Show inactive casuals
            </label>
          )}
          {loading ? (
            <div className="text-sm text-slate-400">Loading...</div>
          ) : shown.length === 0 ? (
            <div className="card text-center py-8 text-slate-400">No casuals yet. Tap "Add Casual" to start.</div>
          ) : (
            <div className="space-y-2">
              {shown.map((c) => (
                <Link key={c._id} to={`/casuals/${c._id}`} className="card flex items-center gap-3 hover:bg-slate-50" data-casual-row={c._id}>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-ink-900">
                      {c.name}
                      {c.active === false && <span className="badge bg-slate-100 text-slate-500 ml-2">Inactive</span>}
                    </div>
                    <div className="text-xs text-slate-400">
                      {c.daysWorked} {c.daysWorked === 1 ? 'day' : 'days'} - {c.sitesWorked} {c.sitesWorked === 1 ? 'site' : 'sites'}
                      {c.lastWorked ? ` - last worked ${formatDate(c.lastWorked)}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    {c.balance > 0 ? (
                      <div className="text-sm font-bold text-red-600">Owed {formatKES(c.balance)}</div>
                    ) : c.balance < 0 ? (
                      <div className="text-sm font-bold text-blue-600">Advance {formatKES(-c.balance)}</div>
                    ) : (
                      <div className="text-sm font-semibold text-green-700">Settled</div>
                    )}
                    <div className="text-xs text-slate-400">Earned {formatKES(c.earned)}</div>
                  </div>
                  <ChevronRight size={16} className="text-slate-300" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'sites' && (
        <>
          <select className="input w-auto" value={period} onChange={(e) => setPeriod(e.target.value)} data-casual-period="1">
            <option value="month">This month</option>
            <option value="last">Last month</option>
            <option value="year">This year</option>
            <option value="all">All time</option>
          </select>
          {!report ? (
            <div className="text-sm text-slate-400">Loading...</div>
          ) : report.rows.length === 0 ? (
            <div className="card text-center py-8 text-slate-400">No casual work recorded for this period.</div>
          ) : (
            <div className="card p-0 overflow-hidden">
              {report.rows.map((r, i) => {
                const key = r.site ? r.site._id : 'none';
                return (
                  <div key={key} className="border-b border-slate-50 last:border-0" data-casual-site-row={key}>
                    <button onClick={() => setOpen({ ...open, [key]: !open[key] })} className="w-full flex items-center gap-2 px-4 py-3 text-left">
                      {open[key] ? <ChevronDown size={15} className="text-slate-400" /> : <ChevronRight size={15} className="text-slate-400" />}
                      <span className="flex-1 font-medium text-ink-900">{r.site ? siteLabel(r.site) : 'No site (general work)'}</span>
                      <span className="text-xs text-slate-400">{r.days} {r.days === 1 ? 'day' : 'days'}</span>
                      <span className="font-bold text-ink-900">{formatKES(r.cost)}</span>
                    </button>
                    {open[key] && (
                      <div className="px-10 pb-3 space-y-1">
                        {r.workers.map((w) => (
                          <div key={w.casual} className="flex justify-between text-sm text-slate-600">
                            <span>{w.name} <span className="text-xs text-slate-400">({w.days} {w.days === 1 ? 'day' : 'days'})</span></span>
                            <span>{formatKES(w.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="flex justify-between px-4 py-3 bg-slate-50 font-bold text-ink-900" data-casual-report-total="1">
                <span>Total labour cost ({report.totals.days} days)</span>
                <span>{formatKES(report.totals.cost)}</span>
              </div>
            </div>
          )}
        </>
      )}

      <CasualWorkModal open={workOpen} onClose={() => setWorkOpen(false)} casuals={casuals} sites={sites} onSitesChange={setSites} onCasualsChange={setCasuals} onSaved={() => { load(); setTick((t) => t + 1); }} />
      <CasualPayModal open={payOpen} onClose={() => setPayOpen(false)} casuals={casuals} sites={sites} onSitesChange={setSites} onCasualsChange={setCasuals} onSaved={() => { load(); setTick((t) => t + 1); }} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Casual">
        <div className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div>
            <label className="label">Name</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Peter Kamau" data-casual-name="1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Phone (optional)</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07..." />
            </div>
            <div>
              <label className="label">Usual pay per day (KES)</label>
              <input type="number" min="0" className="input" value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: e.target.value })} placeholder="e.g. 1000" />
            </div>
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. electrician's helper" />
          </div>
          <button onClick={save} disabled={saving || !form.name.trim()} className="btn-primary w-full" data-casual-save="1">
            {saving ? 'Saving...' : 'Add Casual'}
          </button>
        </div>
      </Modal>
    </div>
  );
}