import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import api from '../api/axios';
import Modal from './Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES, formatDate } from '../utils/format.js';
import { compressImage } from '../utils/compressImage.js';

const CATEGORIES = [
  'Materials', 'Transport', 'Tools & Equipment', 'Airtime & Data',
  'Meals', 'Rent & Utilities', 'Licences & Fees', 'Other',
];

// today's date in Kenya time, as YYYY-MM-DD
const today = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const emptyForm = () => ({ date: today(), amount: '', category: 'Materials', description: '', notes: '', billToClient: true });


// Money you spent on this one job. A payment can later "cover" an expense (money paid to you to refund it).
// Covering an expense never changes the job's paid / outstanding / fare figures.
export default function JobExpensesTab({ job, onChange }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [coverFor, setCoverFor] = useState(null);
  const [payments, setPayments] = useState([]);
  const [payId, setPayId] = useState('');
  const [coverAmount, setCoverAmount] = useState('');
  const [coverError, setCoverError] = useState('');
  const [covering, setCovering] = useState(false);
  const [photoBusy, setPhotoBusy] = useState('');

  const load = () => {
    api
      .get('/expenses')
      .then((res) => setItems(res.data.filter((e) => String(e.job) === String(job._id))))
      .finally(() => setLoading(false));
  };

  useEffect(load, [job._id]);

  const coveredBy = {};
  (job.allocations || []).forEach((a) => {
    if (a.allocationType === 'Expense' && a.expense) {
      const key = String((a.expense && a.expense._id) || a.expense);
      coveredBy[key] = (coveredBy[key] || 0) + a.amount;
    }
  });
  const coveredOf = (e) => coveredBy[String(e._id)] || 0;
  const total = items.reduce((sum, e) => sum + e.amount, 0);
  const covered = items.reduce((sum, e) => sum + Math.min(e.amount, coveredOf(e)), 0);
  const toRecover = Math.max(0, total - covered);
  const billedItems = items.filter((e) => e.billToClient);
  const billed = billedItems.reduce((sum, e) => sum + e.amount, 0);
  const billedLeft = billedItems.reduce((sum, e) => sum + Math.max(0, e.amount - coveredOf(e)), 0);
  const keep = (job.paid || 0) + covered - total;

  const statusOf = (e) => {
    const c = coveredOf(e);
    if (c <= 0) return { text: 'Not covered', cls: 'bg-slate-100 text-slate-500' };
    if (c < e.amount) return { text: 'Partly covered', cls: 'bg-amber-50 text-amber-700' };
    return { text: 'Covered', cls: 'bg-green-50 text-green-700' };
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm());
    setError('');
    setModalOpen(true);
  };

  const openEdit = (e) => {
    setEditingId(e._id);
    setForm({
      date: e.date ? e.date.slice(0, 10) : today(),
      amount: e.amount,
      category: e.category || 'Materials',
      description: e.description || '',
      notes: e.notes || '',
      billToClient: !!e.billToClient,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    setSaving(true);
    setError('');
    const payload = { ...form, amount: Number(form.amount), job: job._id };
    try {
      if (editingId) {
        await api.put(`/expenses/${editingId}`, payload);
        toast.success('Job expense updated');
      } else {
        await api.post('/expenses', payload);
        toast.success('Job expense added');
      }
      setModalOpen(false);
      load();
      onChange();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this job expense?')) return;
    try {
      await api.delete(`/expenses/${id}`);
      setItems((list) => list.filter((x) => x._id !== id));
      toast.success('Job expense deleted');
      load();
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense');
      load();
    }
  };

  const addPhoto = async (e, file) => {
    if (!file) return;
    setPhotoBusy(e._id);
    try {
      const small = await compressImage(file);
      const fd = new FormData();
      fd.append('file', small);
      const { data } = await api.post(`/expenses/${e._id}/receipt`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setItems((list) => list.map((x) => (x._id === e._id ? { ...x, receiptUrl: data.receiptUrl } : x)));
      toast.success('Receipt photo saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not upload the photo - check your signal and try again');
    } finally {
      setPhotoBusy('');
    }
  };

  const removePhoto = async (e) => {
    if (!confirm('Remove this receipt photo?')) return;
    try {
      await api.delete(`/expenses/${e._id}/receipt`);
      setItems((list) => list.map((x) => (x._id === e._id ? { ...x, receiptUrl: '' } : x)));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove the photo');
    }
  };

  const openCover = (e) => {
    setCoverFor(e);
    setPayId('');
    setCoverAmount('');
    setCoverError('');
    api.get('/payments').then((res) => setPayments(res.data.filter((p) => p.unallocated > 0)));
  };

  const pickPayment = (id) => {
    setPayId(id);
    const p = payments.find((x) => x._id === id);
    if (p && coverFor) setCoverAmount(Math.min(p.unallocated, Math.max(0, coverFor.amount - coveredOf(coverFor))));
  };

  const submitCover = async () => {
    setCovering(true);
    setCoverError('');
    try {
      await api.post(`/payments/${payId}/allocate`, {
        jobId: job._id,
        amount: Number(coverAmount),
        allocationType: 'Expense',
        expenseId: coverFor._id,
      });
      toast.success('Expense covered');
      setCoverFor(null);
      onChange();
    } catch (err) {
      setCoverError(err.response?.data?.message || 'Failed to cover the expense');
    } finally {
      setCovering(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-500">
          Things you bought or paid for on this job. When you are later paid extra to refund them, use <b>Cover with payment</b>.
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-1.5">
          <Plus size={16} /> Add Job Expense
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">Spent</div>
          <div className="text-2xl font-bold text-red-600">{formatKES(total)}</div>
          <div className="text-xs text-slate-400 mt-1">{items.length} record(s)</div>
        </div>
        <div className="card">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">Covered by payments</div>
          <div className="text-2xl font-bold text-green-700">{formatKES(covered)}</div>
        </div>
        <div className="card">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">Still to recover</div>
          <div className="text-2xl font-bold text-amber-600">{formatKES(toRecover)}</div>
        </div>
        <div className="card">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">You keep after expenses</div>
          <div className={`text-2xl font-bold ${keep < 0 ? 'text-red-600' : 'text-ink-900'}`}>{formatKES(keep)}</div>
        </div>
      </div>

      {billed > 0 && (
        <div className="text-sm text-slate-600" data-billed-line="1">
          Shown to the client on the statement: <b>{formatKES(billed)}</b> ({formatKES(billedLeft)} still unpaid)
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-400">Loading...</div>
      ) : items.length === 0 ? (
        <div className="card text-center py-8 text-slate-400">No expenses recorded for this job yet.</div>
      ) : (
        <div className="card p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">What it was</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4">Cover</th>
                <th className="py-2.5 px-4">Receipt</th>
                <th className="py-2.5 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => {
                const st = statusOf(e);
                const left = Math.max(0, e.amount - coveredOf(e));
                return (
                  <tr key={e._id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 px-4 text-slate-600">{formatDate(e.date)}</td>
                    <td className="py-2.5 px-4 text-ink-800">{e.category}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {e.description || '-'}
                      {e.billToClient && <span className="badge bg-blue-50 text-blue-700 ml-2" data-billed-badge="1">On client statement</span>}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-red-600">{formatKES(e.amount)}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={`badge ${st.cls}`}>{st.text}</span>
                      {left > 0 && (
                        <button onClick={() => openCover(e)} className="text-brand-600 text-xs font-medium ml-2">Cover with payment</button>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap" data-receipt-cell="1">
                      {e.receiptUrl ? (
                        <>
                          <a href={e.receiptUrl} target="_blank" rel="noreferrer" className="text-brand-600 text-xs font-medium">View photo</a>
                          <button onClick={() => removePhoto(e)} className="text-slate-400 hover:text-red-500 text-xs ml-2">Remove</button>
                        </>
                      ) : (
                        <label className="text-brand-600 text-xs font-medium cursor-pointer">
                          {photoBusy === e._id ? 'Uploading...' : 'Add photo'}
                          <input type="file" accept="image/*" capture="environment" className="hidden" disabled={photoBusy === e._id} onChange={(ev) => addPhoto(e, ev.target.files && ev.target.files[0])} />
                        </label>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button onClick={() => openEdit(e)} className="text-slate-400 hover:text-brand-600 mr-3">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => handleDelete(e._id)} className="text-slate-300 hover:text-red-500">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Job Expense' : 'Add Job Expense'}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input required type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Amount (KES)</label>
              <input required type="number" min="0" step="any" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">What did you buy or pay for?</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Cable ties, tape and connectors" />
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input type="checkbox" className="mt-0.5" checked={!!form.billToClient} onChange={(e) => setForm({ ...form, billToClient: e.target.checked })} data-bill-to-client="1" />
            <span>The client pays this back - show it on his statement and unpaid balance report (untick if it is your own cost)</span>
          </label>
          <button disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Expense'}
          </button>
        </form>
      </Modal>

      <Modal open={!!coverFor} onClose={() => setCoverFor(null)} title="Cover expense with a payment">
        {coverFor && (
          <div className="space-y-3">
            {coverError && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{coverError}</div>}
            <div className="text-sm text-slate-600">
              {coverFor.description || coverFor.category} - {formatKES(coverFor.amount)} (still to cover {formatKES(Math.max(0, coverFor.amount - coveredOf(coverFor)))})
            </div>
            <div>
              <label className="label">Payment with money left</label>
              <select className="input" value={payId} onChange={(e) => pickPayment(e.target.value)}>
                <option value="">Select a payment...</option>
                {payments.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.mpesaTransaction?.transactionCode || p.method} - {formatKES(p.unallocated)} left ({formatDate(p.receivedDate)})
                  </option>
                ))}
              </select>
              {payments.length === 0 && <div className="text-xs text-slate-400 mt-1">No payment has money left. Add the payment first, then come back.</div>}
            </div>
            <div>
              <label className="label">Amount to use (KES)</label>
              <input type="number" min="0" step="any" className="input" value={coverAmount} disabled={!payId} onChange={(e) => setCoverAmount(e.target.value)} />
            </div>
            <button type="button" disabled={!payId || !(Number(coverAmount) > 0) || covering} onClick={submitCover} className="btn-primary w-full">
              {covering ? 'Saving...' : 'Cover expense'}
            </button>
            <div className="text-xs text-slate-400">This does not change what the client has paid for the job.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}