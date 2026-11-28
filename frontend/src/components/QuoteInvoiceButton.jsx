import { useState } from 'react';
import { FileText } from 'lucide-react';
import api from '../api/axios';
import Modal from './Modal.jsx';
import { formatKES } from '../utils/format.js';
import { todayNairobi } from '../utils/dates.js';

const siteOf = (site) => {
  if (!site) return '';
  return site.siteType === 'Bank' ? [site.bankName, site.branch].filter(Boolean).join(' - ') : site.siteName || '';
};
const addDays = (ymd, n) => new Date(new Date(`${ymd}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

// One tap on a job: make a quote or an invoice as a PDF, with your details and the agreed total filled in.
export default function QuoteInvoiceButton({ job }) {
  const visits = job.attendanceCount || (job.attendance || []).length || 0;
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(visits > 0 ? 'Invoice' : 'Quote');
  const [days, setDays] = useState(visits || 1);
  const [rate, setRate] = useState(job.rate || 0);
  const [workTotal, setWorkTotal] = useState('');
  const [withMaterials, setWithMaterials] = useState(true);
  const [withFares, setWithFares] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // an agreed total on the job (or the days worked) fills the work line unless you type your own amount
  const autoWork = kind === 'Invoice' && visits > 0 && Number(days) === visits ? Number(job.expected) || Number(days) * Number(rate) : Number(days) * Number(rate);
  const work = workTotal === '' ? autoWork : Number(workTotal);

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const [{ data: settings }, { data: expenses }] = await Promise.all([api.get('/settings'), api.get('/expenses')]);
      const materials = withMaterials ? (expenses || []).filter((e) => String(e.job) === String(job._id) && e.billToClient) : [];
      const faresSpent = (job.attendance || []).reduce((s, a) => s + (a.fare || 0), 0);
      const lines = [{ description: `${job.jobType || 'Callout'}${siteOf(job.site) ? ` - ${siteOf(job.site)}` : ''}`, qty: Number(days) || 1, rate: Number(rate) || 0, amount: work }];
      materials.forEach((m) => lines.push({ description: `Materials: ${m.description || m.category}`, qty: 1, rate: m.amount, amount: m.amount }));
      if (withFares && faresSpent > 0) lines.push({ description: 'Transport / fares', qty: 1, rate: faresSpent, amount: faresSpent });
      const subtotal = lines.reduce((s, l) => s + l.amount, 0);

      // what the client has already paid: job payments, plus any billed materials that payments have covered
      const coveredMaterials = (job.allocations || [])
        .filter((a) => a.allocationType === 'Expense' && materials.some((m) => String(m._id) === String((a.expense && a.expense._id) || a.expense)))
        .reduce((s, a) => s + a.amount, 0);
      const paid = kind === 'Invoice' ? Math.min(subtotal, (job.paid || 0) + coveredMaterials) : 0;

      let preparedBy = '';
      try { preparedBy = JSON.parse(localStorage.getItem('wt_user') || '{}').name || ''; } catch (e) { preparedBy = ''; }
      const today = todayNairobi();
      const number = `${kind === 'Quote' ? 'QT' : 'INV'}-${today.replace(/-/g, '')}-${String(job._id).slice(-4).toUpperCase()}`;

      const { buildQuotePdf } = await import('../utils/quotePdf.js');
      const doc = await buildQuotePdf({
        kind, number, issueDate: today, dueDate: addDays(today, kind === 'Quote' ? 30 : 14),
        business: { name: settings.businessName || preparedBy, phone: settings.businessPhone, email: settings.businessEmail, paymentInfo: settings.paymentInfo },
        client: { name: (job.client && job.client.name) || '', contactPerson: job.client && job.client.contactPerson, phone: job.client && job.client.phone },
        siteText: siteOf(job.site), jobCardRef: job.jobCardRef, description: job.description,
        lines, subtotal, paid, balance: Math.max(0, subtotal - paid), notes,
      });
      doc.save(`${number}.pdf`);
      setOpen(false);
    } catch (e) {
      setError('Could not create the PDF. Check your signal and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700" data-quote-button="1">
        <FileText size={15} /> Quote / Invoice
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Quote or invoice PDF">
        <div className="space-y-3" data-quote-form="1">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div className="flex gap-2">
            {['Quote', 'Invoice'].map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)} data-kind={k}
                className={`flex-1 py-2 rounded-lg text-sm font-medium border ${kind === k ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}>
                {k}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">Days</label><input type="number" min="1" className="input" value={days} onChange={(e) => { setDays(e.target.value); setWorkTotal(''); }} /></div>
            <div><label className="label">Rate</label><input type="number" min="0" className="input" value={rate} onChange={(e) => { setRate(e.target.value); setWorkTotal(''); }} /></div>
            <div><label className="label">Work total</label><input type="number" min="0" className="input" value={workTotal === '' ? autoWork : workTotal} onChange={(e) => setWorkTotal(e.target.value)} data-work-total="1" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={withMaterials} onChange={(e) => setWithMaterials(e.target.checked)} /> Include materials marked for the client</label>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={withFares} onChange={(e) => setWithFares(e.target.checked)} /> Include fares as a line</label>
          <div><label className="label">{kind === 'Quote' ? 'Terms (optional)' : 'Notes (optional)'}</label><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="text-xs text-slate-500">Work: {formatKES(work)}. Your business name, phone, email and payment details come from Settings.</div>
          <button type="button" disabled={busy} onClick={create} className="btn-primary w-full" data-create-pdf="1">{busy ? 'Creating...' : `Download ${kind} PDF`}</button>
        </div>
      </Modal>
    </>
  );
}