import { useEffect, useState } from 'react';
import api from '../api/axios';
import Modal from './Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES, siteLabel } from '../utils/format.js';
import { todayNairobi } from '../utils/dates.js';
import { parseMpesaSent, matchCasual } from '../utils/mpesaSent.js';

const METHODS = ['Cash', 'M-PESA', 'Bank Transfer', 'Other'];
const SITE_TYPES = ['Bank', 'Office', 'Shop', 'Warehouse', 'Institution', 'Customer Premises', 'Other'];
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dayOf = (d) => String(d || '').slice(0, 10);
export const siteWithClient = (s) => `${siteLabel(s)}${s.client && s.client.name ? ` (${s.client.name})` : ''}`;

const ErrorBox = ({ text }) => (text ? <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{text}</div> : null);
const NEW = '__new__';

// ---- add a site without leaving the screen (same fields as the Jobs page quick add) ----
export function QuickSiteModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const blank = { client: '', siteType: 'Bank', bankName: '', branch: '', siteName: '', town: '', county: '' };
  const [clients, setClients] = useState([]);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(blank);
    setError('');
    api.get('/clients').then((res) => setClients(res.data)).catch(() => {});
  }, [open]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/sites', form);
      toast.success('Site added');
      const client = clients.find((c) => c._id === form.client);
      onCreated({ ...data, client: client ? { _id: client._id, name: client.name } : data.client });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add the site');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Quick Add Site">
      <form onSubmit={save} className="space-y-3" data-quick-site="1">
        <ErrorBox text={error} />
        <div>
          <label className="label">Client this site belongs to</label>
          <select required className="input" value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} data-quick-site-client="1">
            <option value="">Select a client...</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Site Type</label>
          <select className="input" value={form.siteType} onChange={(e) => setForm({ ...form, siteType: e.target.value })}>
            {SITE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        {form.siteType === 'Bank' ? (
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Bank Name</label><input required className="input" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} data-quick-site-bank="1" /></div>
            <div><label className="label">Branch</label><input required className="input" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} /></div>
          </div>
        ) : (
          <div><label className="label">Site Name</label><input required className="input" value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} /></div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Town</label><input className="input" value={form.town} onChange={(e) => setForm({ ...form, town: e.target.value })} /></div>
          <div><label className="label">County</label><input className="input" value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })} /></div>
        </div>
        <button disabled={saving} className="btn-primary w-full" data-quick-site-save="1">{saving ? 'Saving...' : 'Add Site & Continue'}</button>
      </form>
    </Modal>
  );
}

// ---- add a casual without leaving the screen ----
export function QuickCasualModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', dailyRate: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setForm({ name: '', phone: '', dailyRate: '' }); setError(''); } }, [open]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/casuals', { ...form, dailyRate: form.dailyRate === '' ? 0 : Number(form.dailyRate) });
      toast.success('Casual added');
      onCreated({ ...data, balance: 0 });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add the casual');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Casual">
      <div className="space-y-3" data-quick-casual="1">
        <ErrorBox text={error} />
        <div><label className="label">Name</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-quick-casual-name="1" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Phone (optional)</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07..." /></div>
          <div><label className="label">Usual pay per day</label><input type="number" min="0" className="input" value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: e.target.value })} /></div>
        </div>
        <button onClick={save} disabled={saving || !form.name.trim()} className="btn-primary w-full" data-quick-casual-save="1">{saving ? 'Saving...' : 'Add Casual'}</button>
      </div>
    </Modal>
  );
}

// the casual picker used inside the work and pay pop-ups; hidden when the casual is already known
function CasualPick({ casuals, value, onChange, onNew }) {
  return (
    <div>
      <label className="label">Casual</label>
      <select className="input" value={value} onChange={(e) => (e.target.value === NEW ? onNew() : onChange(e.target.value))} data-pick-casual="1">
        <option value="">Select a casual...</option>
        {casuals.filter((c) => c.active !== false).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        <option value={NEW}>+ New casual</option>
      </select>
    </div>
  );
}

function SitePick({ sites, value, onChange, onNew, label = 'Site', empty = 'No site (general work)' }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="label">{label}</label>
        <button type="button" onClick={onNew} className="text-xs font-medium text-brand-600 mb-1" data-new-site="1">+ New Site</button>
      </div>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)} data-pick-site="1">
        <option value="">{empty}</option>
        {sites.map((s) => <option key={s._id} value={s._id}>{siteWithClient(s)}</option>)}
      </select>
    </div>
  );
}

// ---- record work: pick the casual (unless fixed), the site (or add one), days and pay ----
export function CasualWorkModal({ open, onClose, casuals, casualId: fixedId, entry, sites, onSitesChange, onCasualsChange, onSaved }) {
  const toast = useToast();
  const [casualId, setCasualId] = useState('');
  const [f, setF] = useState({ site: '', date: todayNairobi(), days: '1', rate: '', amount: '', description: '' });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [siteOpen, setSiteOpen] = useState(false);
  const [casualOpen, setCasualOpen] = useState(false);

  const rateOf = (id) => Number((casuals.find((c) => c._id === id) || {}).dailyRate || 0);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (entry) {
      setCasualId(entry.casual || fixedId || '');
      setF({ site: entry.site ? entry.site._id : '', date: dayOf(entry.date), days: String(entry.days), rate: String(entry.rate), amount: String(entry.amount), description: entry.description || '' });
      setTouched(true);
    } else {
      const id = fixedId || '';
      const rate = rateOf(id);
      setCasualId(id);
      setF({ site: '', date: todayNairobi(), days: '1', rate: rate ? String(rate) : '', amount: rate ? String(rate) : '', description: '' });
      setTouched(false);
    }
  }, [open]);

  const change = (patch) => {
    const next = { ...f, ...patch };
    if (!touched && ('days' in patch || 'rate' in patch)) next.amount = String(round(Number(next.days) * Number(next.rate)));
    setF(next);
  };
  const pickCasual = (id) => {
    setCasualId(id);
    if (!touched) {
      const rate = rateOf(id);
      setF((prev) => ({ ...prev, rate: rate ? String(rate) : prev.rate, amount: String(round(Number(prev.days) * (rate || Number(prev.rate)))) }));
    }
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { casual: casualId, site: f.site || null, date: f.date, days: Number(f.days), rate: Number(f.rate), amount: Number(f.amount), description: f.description };
      if (entry) await api.put(`/casual-work/${entry._id}`, body);
      else await api.post('/casual-work', body);
      toast.success(entry ? 'Work updated' : 'Work added');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save the work');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={entry ? 'Edit Work' : 'Add Work'}>
        <div className="space-y-3" data-work-modal="1">
          <ErrorBox text={error} />
          {!fixedId && !entry && <CasualPick casuals={casuals} value={casualId} onChange={pickCasual} onNew={() => setCasualOpen(true)} />}
          <SitePick sites={sites} value={f.site} onChange={(v) => change({ site: v })} onNew={() => setSiteOpen(true)} />
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Date</label><input type="date" className="input" value={f.date} onChange={(e) => change({ date: e.target.value })} /></div>
            <div><label className="label">Days worked</label><input type="number" min="0" step="0.5" className="input" value={f.days} onChange={(e) => change({ days: e.target.value })} data-work-days="1" /></div>
            <div><label className="label">Pay per day (KES)</label><input type="number" min="0" className="input" value={f.rate} onChange={(e) => change({ rate: e.target.value })} data-work-rate="1" /></div>
            <div><label className="label">Amount (KES)</label><input type="number" min="0" className="input" value={f.amount} onChange={(e) => { setTouched(true); setF({ ...f, amount: e.target.value }); }} data-work-amount="1" /></div>
          </div>
          <div className="text-xs text-slate-400">The amount is days x pay per day. Type a different amount if you agreed a fixed pay.</div>
          <div><label className="label">What was done (optional)</label><input className="input" value={f.description} onChange={(e) => change({ description: e.target.value })} placeholder="e.g. cable pulling, trenching" /></div>
          <button onClick={save} disabled={busy || !casualId || !f.date || f.amount === ''} className="btn-primary w-full" data-work-save="1">{busy ? 'Saving...' : entry ? 'Save Changes' : 'Add Work'}</button>
        </div>
      </Modal>
      <QuickSiteModal open={siteOpen} onClose={() => setSiteOpen(false)} onCreated={(s) => { onSitesChange([...sites, s]); setF((prev) => ({ ...prev, site: s._id })); }} />
      <QuickCasualModal open={casualOpen} onClose={() => setCasualOpen(false)} onCreated={(c) => { onCasualsChange([...casuals, c]); pickCasual(c._id); }} />
    </>
  );
}

// ---- pay a casual: pick the casual (unless fixed), type the details or paste the M-PESA message ----
export function CasualPayModal({ open, onClose, casuals, casualId: fixedId, entry, sites, onSitesChange, onCasualsChange, onSaved }) {
  const toast = useToast();
  const [casualId, setCasualId] = useState('');
  const [f, setF] = useState({ amount: '', date: todayNairobi(), method: 'Cash', reference: '', site: '', notes: '' });
  const [paste, setPaste] = useState('');
  const [parsed, setParsed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [siteOpen, setSiteOpen] = useState(false);
  const [casualOpen, setCasualOpen] = useState(false);

  const balanceOf = (id) => Number((casuals.find((c) => c._id === id) || {}).balance || 0);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPaste('');
    setParsed(null);
    if (entry) {
      setCasualId(entry.casual || fixedId || '');
      setF({ amount: String(entry.amount), date: dayOf(entry.date), method: entry.method, reference: entry.reference || '', site: entry.site ? entry.site._id : '', notes: entry.notes || '' });
    } else {
      const id = fixedId || '';
      setCasualId(id);
      setF({ amount: balanceOf(id) > 0 ? String(balanceOf(id)) : '', date: todayNairobi(), method: 'Cash', reference: '', site: '', notes: '' });
    }
  }, [open]);

  const pickCasual = (id) => {
    setCasualId(id);
    if (!entry && !paste && balanceOf(id) > 0) setF((prev) => ({ ...prev, amount: String(balanceOf(id)) }));
  };

  // reading a pasted M-PESA "sent" message fills in the amount, date, code and (when it can tell) the casual
  const readMessage = (text) => {
    setPaste(text);
    if (!text.trim()) { setParsed(null); return; }
    const p = parseMpesaSent(text);
    setParsed(p);
    if (!p.ok) return;
    setF((prev) => ({ ...prev, amount: String(p.amount), date: p.date, method: 'M-PESA', reference: p.code }));
    if (!fixedId && !casualId) {
      const match = matchCasual(casuals, p);
      if (match) setCasualId(match._id);
    }
  };

  const current = casuals.find((c) => c._id === casualId);
  const looksWrong = parsed && parsed.ok && current && matchCasual([current], parsed) === null && (parsed.name || parsed.phone);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = { casual: casualId, amount: Number(f.amount), date: f.date, method: f.method, reference: f.reference, site: f.site || null, notes: f.notes };
      if (entry) await api.put(`/casual-pay/${entry._id}`, body);
      else await api.post('/casual-pay', body);
      toast.success(entry ? 'Payment updated' : 'Payment recorded');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save the payment');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={entry ? 'Edit Payment' : current ? `Pay ${current.name}` : 'Pay a Casual'}>
        <div className="space-y-3" data-pay-modal="1">
          <ErrorBox text={error} />
          {!entry && (
            <div>
              <label className="label">Paste the M-PESA message (optional)</label>
              <textarea rows={3} className="input" value={paste} onChange={(e) => readMessage(e.target.value)} placeholder="Paste the M-PESA confirmation you got when you sent the money" data-pay-paste="1" />
              {parsed && parsed.ok && (
                <div className="text-xs text-green-700 mt-1" data-pay-parsed="1">
                  Read: {formatKES(parsed.amount)} sent to {parsed.name || 'recipient'}{parsed.phone ? ` (${parsed.phone})` : ''} on {parsed.date}{parsed.fee ? ` - M-PESA charge ${formatKES(parsed.fee)} not counted` : ''}
                </div>
              )}
              {parsed && !parsed.ok && <div className="text-xs text-amber-600 mt-1">{parsed.warnings[0] || 'Could not read this message. Type the details below.'}</div>}
              {looksWrong && <div className="text-xs text-amber-600 mt-1" data-pay-mismatch="1">Check: this message was sent to {parsed.name || parsed.phone}, not {current.name}.</div>}
            </div>
          )}
          {!fixedId && !entry && <CasualPick casuals={casuals} value={casualId} onChange={pickCasual} onNew={() => setCasualOpen(true)} />}
          {current && !entry && <div className="text-xs text-slate-400">{current.name}: you owe {formatKES(Math.max(0, balanceOf(casualId)))}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount paid (KES)</label>
              <input type="number" min="0" className="input" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} data-pay-amount="1" />
              {!entry && balanceOf(casualId) > 0 && Number(f.amount) !== balanceOf(casualId) && (
                <button type="button" onClick={() => setF({ ...f, amount: String(balanceOf(casualId)) })} className="text-xs text-brand-600 font-medium mt-1">Pay full balance ({formatKES(balanceOf(casualId))})</button>
              )}
            </div>
            <div><label className="label">Date paid</label><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Paid by</label>
            <div className="grid grid-cols-4 gap-2">
              {METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setF({ ...f, method: m })} className={`py-2 rounded-lg text-xs font-medium border ${f.method === m ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}>{m}</button>
              ))}
            </div>
          </div>
          {f.method !== 'Cash' && <div><label className="label">Reference (M-PESA code)</label><input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value.toUpperCase() })} data-pay-ref="1" /></div>}
          <SitePick sites={sites} value={f.site} onChange={(v) => setF({ ...f, site: v })} onNew={() => setSiteOpen(true)} label="Paid for work at (optional)" empty="Not for one site" />
          <div><label className="label">Note (optional)</label><input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. advance, weekly pay" /></div>
          <button onClick={save} disabled={busy || !casualId || !(Number(f.amount) > 0)} className="btn-primary w-full" data-pay-save="1">{busy ? 'Saving...' : entry ? 'Save Changes' : 'Record Payment'}</button>
        </div>
      </Modal>
      <QuickSiteModal open={siteOpen} onClose={() => setSiteOpen(false)} onCreated={(s) => { onSitesChange([...sites, s]); setF((prev) => ({ ...prev, site: s._id })); }} />
      <QuickCasualModal open={casualOpen} onClose={() => setCasualOpen(false)} onCreated={(c) => { onCasualsChange([...casuals, c]); pickCasual(c._id); }} />
    </>
  );
}