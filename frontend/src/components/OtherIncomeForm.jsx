import { useEffect, useState } from 'react';
import api from '../api/axios';
import Modal from './Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { todayNairobi } from '../utils/dates.js';
import { postOrQueue, parseMessage, newObjectId } from '../utils/offlineQueue.js';

export const INCOME_KINDS = ['Deal / Commission', 'Bonus', 'Gift', 'Refund', 'Salary', 'Other'];

const blank = () => ({ amount: '', date: todayNairobi(), source: 'Deal / Commission', description: '', reference: '', notes: '' });

// Add or edit one "other income" entry (money that is not from a job).
export default function OtherIncomeForm({ open, onClose, entry, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(blank());
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setMessage('');
    setError('');
    setForm(
      entry
        ? {
            amount: entry.amount,
            date: entry.date ? String(entry.date).slice(0, 10) : todayNairobi(),
            source: entry.source || 'Other',
            description: entry.description || '',
            reference: entry.reference || '',
            notes: entry.notes || '',
          }
        : blank()
    );
  }, [open, entry]);

  const fillFromMessage = async () => {
    if (!message.trim()) return;
    try {
      const { parsed } = await parseMessage(message);
      if (!parsed || !parsed.amount) {
        setError('Could not read that message. You can type the amount yourself.');
        return;
      }
      setError('');
      setForm((f) => ({
        ...f,
        amount: parsed.amount,
        date: parsed.transactionDate ? new Date(new Date(parsed.transactionDate).getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10) : f.date,
        reference: parsed.transactionCode || f.reference,
        description: f.description || (parsed.sender ? `From ${parsed.sender}` : ''),
      }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not read that message');
    }
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setSaving(true);
    setError('');
    const body = { ...form, amount: Number(form.amount) };
    try {
      if (entry) {
        await api.put(`/income/${entry._id}`, body);
        toast.success('Income updated');
      } else {
        const res = await postOrQueue('/income', { ...body, clientRequestId: newObjectId() }, `Income ${form.source} - KES ${body.amount}`);
        toast.success(res.queued ? 'No signal - saved on this phone, it will sync later' : 'Income added');
      }
      onClose();
      if (onSaved) onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save income');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={entry ? 'Edit Income' : 'Add Other Income'}>
      <form onSubmit={submit} className="space-y-3" data-income-form="1">
        {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Amount (KES)</label>
            <input required type="number" min="0" step="any" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div>
            <label className="label">Date received</label>
            <input required type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Kind</label>
          <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
            {INCOME_KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </div>
        <div>
          <label className="label">What was it for?</label>
          <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Deal closed with ..." />
        </div>
        {!entry && (
          <div>
            <label className="label">Paste M-PESA message (optional)</label>
            <textarea className="input" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} />
            <button type="button" onClick={fillFromMessage} className="text-brand-600 text-xs font-medium mt-1">Fill the form from the message</button>
          </div>
        )}
        <div>
          <label className="label">M-PESA code / reference (optional)</label>
          <input className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        </div>
        <div>
          <label className="label">Notes (optional)</label>
          <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Saving...' : entry ? 'Save Changes' : 'Save Income'}</button>
      </form>
    </Modal>
  );
}