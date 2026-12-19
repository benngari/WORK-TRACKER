import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, FileDown, MessageCircle, Wallet } from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES, formatDate, siteLabel } from '../utils/format.js';
import { todayNairobi } from '../utils/dates.js';

const METHODS = ['Cash', 'M-PESA', 'Bank Transfer', 'Other'];
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dayOf = (d) => String(d || '').slice(0, 10);

// 07xx / 7xx / +2547xx  ->  2547xx for a WhatsApp link
const whatsappNumber = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('254')) return d;
  if (d.startsWith('0')) return `254${d.slice(1)}`;
  return d.length === 9 ? `254${d}` : d;
};

const blankWork = (rate) => ({ site: '', date: todayNairobi(), days: '1', rate: String(rate || ''), amount: String(round(rate || 0)), description: '' });
const blankPay = (balance) => ({ amount: balance > 0 ? String(balance) : '', date: todayNairobi(), method: 'Cash', reference: '', site: '', notes: '' });

// One casual: their work at each site, the payments you made, and the balance you still owe.
export default function CasualDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [sites, setSites] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [workOpen, setWorkOpen] = useState(false);
  const [workId, setWorkId] = useState(null);
  const [work, setWork] = useState(blankWork(0));
  const [amountTouched, setAmountTouched] = useState(false);

  const [payOpen, setPayOpen] = useState(false);
  const [payId, setPayId] = useState(null);
  const [pay, setPay] = useState(blankPay(0));

  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ name: '', phone: '', dailyRate: '', notes: '', active: true });

  const load = () => api.get(`/casuals/${id}`).then((res) => setData(res.data)).catch(() => setData(false));
  useEffect(() => { load(); api.get('/sites').then((res) => setSites(res.data)).catch(() => {}); }, [id]);

  if (data === null) return <div className="text-sm text-slate-400">Loading...</div>;
  if (data === false) return <div className="card text-slate-500">This casual was not found. <Link to="/casuals" className="text-brand-600 font-medium">Back to Casual Workers</Link></div>;

  const { casual, totals } = data;
  const siteName = (s) => `${siteLabel(s)}${s.client && s.client.name ? ` (${s.client.name})` : ''}`;

  // ---- work ----
  const openWork = (w) => {
    setError('');
    if (w) {
      setWorkId(w._id);
      setWork({ site: w.site ? w.site._id : '', date: dayOf(w.date), days: String(w.days), rate: String(w.rate), amount: String(w.amount), description: w.description || '' });
      setAmountTouched(true);
    } else {
      setWorkId(null);
      setWork(blankWork(casual.dailyRate));
      setAmountTouched(false);
    }
    setWorkOpen(true);
  };
  const changeWork = (patch) => {
    const next = { ...work, ...patch };
    if (!amountTouched && ('days' in patch || 'rate' in patch)) next.amount = String(round(Number(next.days) * Number(next.rate)));
    setWork(next);
  };
  const saveWork = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { casual: casual._id, site: work.site || null, date: work.date, days: Number(work.days), rate: Number(work.rate), amount: Number(work.amount), description: work.description };
      if (workId) await api.put(`/casual-work/${workId}`, body);
      else await api.post('/casual-work', body);
      toast.success(workId ? 'Work updated' : 'Work added');
      setWorkOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save the work');
    } finally {
      setBusy(false);
    }
  };
  const removeWork = async (w) => {
    if (!confirm('Delete this work entry? It will reduce what you owe.')) return;
    try {
      await api.delete(`/casual-work/${w._id}`);
      toast.success('Work deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
    }
  };

  // ---- payments ----
  const openPay = (p) => {
    setError('');
    if (p) {
      setPayId(p._id);
      setPay({ amount: String(p.amount), date: dayOf(p.date), method: p.method, reference: p.reference || '', site: p.site ? p.site._id : '', notes: p.notes || '' });
    } else {
      setPayId(null);
      setPay(blankPay(totals.balance));
    }
    setPayOpen(true);
  };
  const savePay = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { casual: casual._id, amount: Number(pay.amount), date: pay.date, method: pay.method, reference: pay.reference, site: pay.site || null, notes: pay.notes };
      if (payId) await api.put(`/casual-pay/${payId}`, body);
      else await api.post('/casual-pay', body);
      toast.success(payId ? 'Payment updated' : 'Payment recorded');
      setPayOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save the payment');
    } finally {
      setBusy(false);
    }
  };
  const removePay = async (p) => {
    if (!confirm('Delete this payment? It will increase what you owe.')) return;
    try {
      await api.delete(`/casual-pay/${p._id}`);
      toast.success('Payment deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
    }
  };

  // ---- the casual ----
  const openEdit = () => {
    setError('');
    setEdit({ name: casual.name, phone: casual.phone || '', dailyRate: String(casual.dailyRate || ''), notes: casual.notes || '', active: casual.active !== false });
    setEditOpen(true);
  };
  const saveEdit = async () => {
    setBusy(true);
    setError('');
    try {
      await api.put(`/casuals/${casual._id}`, { ...edit, dailyRate: edit.dailyRate === '' ? 0 : Number(edit.dailyRate) });
      toast.success('Saved');
      setEditOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save');
    } finally {
      setBusy(false);
    }
  };
  const deleteCasual = async () => {
    if (!confirm(`Delete ${casual.name}? This only works for a casual with no records.`)) return;
    try {
      await api.delete(`/casuals/${casual._id}`);
      toast.success('Casual deleted');
      navigate('/casuals');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete');
    }
  };

  // ---- share ----
  const downloadPdf = async () => {
    try {
      const { buildCasualPdf } = await import('../utils/casualPdf.js');
      const doc = await buildCasualPdf({ casual, work: data.work, payments: data.payments, totals, bySite: data.bySite });
      doc.save(`${casual.name.replace(/[^a-z0-9]+/gi, '-')}-statement.pdf`);
    } catch (err) {
      toast.error('Could not make the PDF');
    }
  };
  const message = `Hi ${casual.name.split(' ')[0]}, your casual work so far: ${totals.days} days, earned ${formatKES(totals.earned)}, paid ${formatKES(totals.paid)}. ${totals.balance > 0 ? `Balance I owe you: ${formatKES(totals.balance)}.` : totals.balance < 0 ? `You have an advance of ${formatKES(-totals.balance)}.` : 'You are fully paid.'}`;
  const wa = `https://wa.me/${whatsappNumber(casual.phone)}?text=${encodeURIComponent(message)}`;

  return (
    <div className="space-y-4" data-casual-detail="1">
      <Link to="/casuals" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft size={15} /> Casual Workers</Link>

      <div className="card space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-xl font-bold text-ink-900">{casual.name}{casual.active === false && <span className="badge bg-slate-100 text-slate-500 ml-2">Inactive</span>}</div>
            <div className="text-sm text-slate-500">
              {casual.phone ? <a href={`tel:${casual.phone}`} className="text-brand-600">{casual.phone}</a> : 'No phone saved'}
              {casual.dailyRate > 0 && <span> - usual pay {formatKES(casual.dailyRate)} a day</span>}
            </div>
            {casual.notes && <div className="text-xs text-slate-400 mt-1">{casual.notes}</div>}
          </div>
          <button onClick={openEdit} className="btn-secondary flex items-center gap-1.5 text-sm"><Pencil size={14} /> Edit</button>
        </div>
        <div className="grid grid-cols-3 gap-3 pt-2">
          <div><div className="text-[11px] font-semibold text-slate-400 uppercase">Earned</div><div className="font-bold text-ink-900">{formatKES(totals.earned)}</div></div>
          <div><div className="text-[11px] font-semibold text-slate-400 uppercase">Paid</div><div className="font-bold text-green-700">{formatKES(totals.paid)}</div></div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase">{totals.balance < 0 ? 'Advance' : 'You owe'}</div>
            <div className={`font-bold ${totals.balance > 0 ? 'text-red-600' : totals.balance < 0 ? 'text-blue-600' : 'text-green-700'}`} data-casual-balance="1">{formatKES(Math.abs(totals.balance))}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button onClick={() => openWork(null)} className="btn-primary flex items-center gap-1.5" data-add-work="1"><Plus size={15} /> Add Work</button>
          <button onClick={() => openPay(null)} className="btn-secondary flex items-center gap-1.5" data-add-pay="1"><Wallet size={15} /> Pay</button>
          <button onClick={downloadPdf} className="btn-secondary flex items-center gap-1.5"><FileDown size={15} /> Statement</button>
          {casual.phone && <a href={wa} target="_blank" rel="noreferrer" className="btn-secondary flex items-center gap-1.5"><MessageCircle size={15} /> WhatsApp</a>}
        </div>
      </div>

      {data.bySite.length > 0 && (
        <div className="card space-y-1" data-casual-bysite="1">
          <div className="font-semibold text-ink-900 text-sm mb-1">Work by site</div>
          {data.bySite.map((b) => (
            <div key={b.site ? b.site._id : 'none'} className="flex justify-between text-sm">
              <span className="text-slate-600">{b.site ? siteLabel(b.site) : 'General work'} <span className="text-xs text-slate-400">({b.days} {b.days === 1 ? 'day' : 'days'})</span></span>
              <span className="font-medium text-ink-900">{formatKES(b.amount)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card space-y-1">
        <div className="font-semibold text-ink-900 text-sm mb-1">Work done</div>
        {data.work.length === 0 && <div className="text-sm text-slate-400 py-3">No work recorded yet. Tap "Add Work".</div>}
        {data.work.map((w) => (
          <div key={w._id} className="flex items-start gap-2 py-2 border-b border-slate-50 last:border-0" data-work-row={w._id}>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-ink-900">{w.site ? siteLabel(w.site) : 'General work'}</div>
              <div className="text-xs text-slate-400">{formatDate(w.date)} - {w.days} {w.days === 1 ? 'day' : 'days'} x {formatKES(w.rate)}{w.description ? ` - ${w.description}` : ''}</div>
            </div>
            <div className="font-bold text-ink-900 text-sm">{formatKES(w.amount)}</div>
            <button onClick={() => openWork(w)} className="text-slate-400 hover:text-slate-600" aria-label="Edit work"><Pencil size={14} /></button>
            <button onClick={() => removeWork(w)} className="text-slate-400 hover:text-red-600" aria-label="Delete work"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>

      <div className="card space-y-1">
        <div className="font-semibold text-ink-900 text-sm mb-1">Payments you made</div>
        {data.payments.length === 0 && <div className="text-sm text-slate-400 py-3">No payments yet.</div>}
        {data.payments.map((p) => (
          <div key={p._id} className="flex items-start gap-2 py-2 border-b border-slate-50 last:border-0" data-pay-row={p._id}>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-ink-900">{p.method}{p.reference ? ` - ${p.reference}` : ''}</div>
              <div className="text-xs text-slate-400">{formatDate(p.date)}{p.site ? ` - for ${siteLabel(p.site)}` : ''}{p.notes ? ` - ${p.notes}` : ''}</div>
            </div>
            <div className="font-bold text-green-700 text-sm">{formatKES(p.amount)}</div>
            <button onClick={() => openPay(p)} className="text-slate-400 hover:text-slate-600" aria-label="Edit payment"><Pencil size={14} /></button>
            <button onClick={() => removePay(p)} className="text-slate-400 hover:text-red-600" aria-label="Delete payment"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>

      <Modal open={workOpen} onClose={() => setWorkOpen(false)} title={workId ? 'Edit Work' : 'Add Work'}>
        <div className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div>
            <label className="label">Site</label>
            <select className="input" value={work.site} onChange={(e) => changeWork({ site: e.target.value })} data-work-site="1">
              <option value="">No site (general work)</option>
              {sites.map((s) => <option key={s._id} value={s._id}>{siteName(s)}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Date</label><input type="date" className="input" value={work.date} onChange={(e) => changeWork({ date: e.target.value })} /></div>
            <div><label className="label">Days worked</label><input type="number" min="0" step="0.5" className="input" value={work.days} onChange={(e) => changeWork({ days: e.target.value })} data-work-days="1" /></div>
            <div><label className="label">Pay per day (KES)</label><input type="number" min="0" className="input" value={work.rate} onChange={(e) => changeWork({ rate: e.target.value })} data-work-rate="1" /></div>
            <div>
              <label className="label">Amount (KES)</label>
              <input type="number" min="0" className="input" value={work.amount} onChange={(e) => { setAmountTouched(true); setWork({ ...work, amount: e.target.value }); }} data-work-amount="1" />
            </div>
          </div>
          <div className="text-xs text-slate-400">The amount is days x pay per day. Type a different amount if you agreed a fixed pay.</div>
          <div><label className="label">What was done (optional)</label><input className="input" value={work.description} onChange={(e) => changeWork({ description: e.target.value })} placeholder="e.g. cable pulling, trenching" /></div>
          <button onClick={saveWork} disabled={busy || !work.date || work.amount === ''} className="btn-primary w-full" data-work-save="1">{busy ? 'Saving...' : workId ? 'Save Changes' : 'Add Work'}</button>
        </div>
      </Modal>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={payId ? 'Edit Payment' : `Pay ${casual.name}`}>
        <div className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount paid (KES)</label>
              <input type="number" min="0" className="input" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} data-pay-amount="1" />
              {!payId && totals.balance > 0 && Number(pay.amount) !== totals.balance && (
                <button type="button" onClick={() => setPay({ ...pay, amount: String(totals.balance) })} className="text-xs text-brand-600 font-medium mt-1">Pay full balance ({formatKES(totals.balance)})</button>
              )}
            </div>
            <div><label className="label">Date paid</label><input type="date" className="input" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Paid by</label>
            <div className="grid grid-cols-4 gap-2">
              {METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setPay({ ...pay, method: m })} className={`py-2 rounded-lg text-xs font-medium border ${pay.method === m ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}>{m}</button>
              ))}
            </div>
          </div>
          {pay.method !== 'Cash' && <div><label className="label">Reference (M-PESA code, optional)</label><input className="input" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value.toUpperCase() })} /></div>}
          <div>
            <label className="label">Paid for work at (optional)</label>
            <select className="input" value={pay.site} onChange={(e) => setPay({ ...pay, site: e.target.value })}>
              <option value="">Not for one site</option>
              {sites.map((s) => <option key={s._id} value={s._id}>{siteName(s)}</option>)}
            </select>
          </div>
          <div><label className="label">Note (optional)</label><input className="input" value={pay.notes} onChange={(e) => setPay({ ...pay, notes: e.target.value })} placeholder="e.g. advance, weekly pay" /></div>
          <button onClick={savePay} disabled={busy || !(Number(pay.amount) > 0)} className="btn-primary w-full" data-pay-save="1">{busy ? 'Saving...' : payId ? 'Save Changes' : 'Record Payment'}</button>
        </div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Casual">
        <div className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div><label className="label">Name</label><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Phone</label><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></div>
            <div><label className="label">Usual pay per day</label><input type="number" min="0" className="input" value={edit.dailyRate} onChange={(e) => setEdit({ ...edit, dailyRate: e.target.value })} /></div>
          </div>
          <div><label className="label">Notes</label><input className="input" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Still working with me (untick to hide from the main list)</label>
          <button onClick={saveEdit} disabled={busy || !edit.name.trim()} className="btn-primary w-full">{busy ? 'Saving...' : 'Save'}</button>
          <button onClick={deleteCasual} className="w-full text-sm text-red-600 font-medium py-1">Delete this casual</button>
        </div>
      </Modal>
    </div>
  );
}