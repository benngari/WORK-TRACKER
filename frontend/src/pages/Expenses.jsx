import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Download, Receipt } from 'lucide-react';
import api from '../api/axios';
import { jobLabel } from '../utils/jobLabel.js';
import { useSearchParams } from 'react-router-dom';
import { postOrQueue } from '../utils/offlineQueue.js';
import { todayNairobi } from '../utils/dates.js';
import { TableSkeleton } from '../components/Skeletons.jsx';
import Modal from '../components/Modal.jsx';
import { formatKES, formatDate } from '../utils/format.js';
import { downloadCSV } from '../utils/exportCsv.js';
import { useToast } from '../context/ToastContext.jsx';

const CATEGORIES = [
  'Transport', 'Tools & Equipment', 'Materials', 'Airtime & Data',
  'Meals', 'Rent & Utilities', 'Licences & Fees', 'Other',
];

const today = () => todayNairobi();
const emptyForm = () => ({ date: today(), amount: '', category: 'Transport', description: '', notes: '', job: '', billToClient: false });

function inPeriod(dateStr, period) {
  if (period === 'all') return true;
  const d = new Date(dateStr);
  const now = new Date();
  if (period === 'year') return d.getFullYear() === now.getFullYear();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export default function Expenses() {
  const toast = useToast();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');
  const [visible, setVisible] = useState(50);
  const [searchParams, setSearchParams] = useSearchParams();
  // opened from a home-screen shortcut (?new=1)
  useEffect(() => {
    if (searchParams.get('new')) {
      openAdd();
      setSearchParams({}, { replace: true });
    }
  }, []);
  const [category, setCategory] = useState('');
  const [jobs, setJobs] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState([]);
  // "Add to job" and "Allocate money" pop-ups
  const [attachFor, setAttachFor] = useState(null);
  const [attach, setAttach] = useState({ job: '', billToClient: true, description: '' });
  const [coverFor, setCoverFor] = useState(null);
  const [payId, setPayId] = useState('');
  const [coverAmount, setCoverAmount] = useState('');
  const [working, setWorking] = useState(false);
  const [popError, setPopError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/expenses').then((res) => setExpenses(res.data)).finally(() => setLoading(false));
    api.get('/payments').then((res) => setPayments(res.data)).catch(() => {});
  };

  // how much of each expense payments have already covered
  const coveredBy = {};
  payments.forEach((p) => (p.allocations || []).forEach((a) => {
    if (a.allocationType === 'Expense' && a.expense) coveredBy[String(a.expense)] = (coveredBy[String(a.expense)] || 0) + Number(a.amount || 0);
  }));
  const coveredOf = (x) => coveredBy[String(x._id)] || 0;
  const withMoneyLeft = payments.filter((p) => p.unallocated > 0);

  const openAttach = (x) => {
    setAttachFor(x);
    setAttach({ job: '', billToClient: true, description: x.description || '' });
    setPopError('');
  };
  const submitAttach = async () => {
    setWorking(true);
    setPopError('');
    try {
      await api.put(`/expenses/${attachFor._id}`, { job: attach.job, billToClient: !!attach.billToClient, description: attach.description });
      toast.success('Expense added to the job');
      setAttachFor(null);
      load();
    } catch (err) {
      setPopError(err.response?.data?.message || 'Failed to add the expense to the job');
    } finally {
      setWorking(false);
    }
  };

  const openCover = (x) => {
    setCoverFor(x);
    setPayId('');
    setCoverAmount('');
    setPopError('');
  };
  const pickPayment = (id) => {
    setPayId(id);
    const p = withMoneyLeft.find((q) => q._id === id);
    if (p && coverFor) setCoverAmount(Math.min(p.unallocated, Math.max(0, coverFor.amount - coveredOf(coverFor))));
  };
  const submitCover = async () => {
    setWorking(true);
    setPopError('');
    try {
      await api.post(`/payments/${payId}/allocate`, { jobId: coverFor.job, amount: Number(coverAmount), allocationType: 'Expense', expenseId: coverFor._id });
      toast.success('Money allocated to the expense');
      setCoverFor(null);
      load();
    } catch (err) {
      setPopError(err.response?.data?.message || 'Failed to allocate the money');
    } finally {
      setWorking(false);
    }
  };

  useEffect(load, []);
  useEffect(() => {
    api.get('/jobs').then((r) => setJobs(r.data)).catch(() => {});
  }, []);

  const filtered = expenses.filter(
    (e) => inPeriod(e.date, period) && (!category || e.category === category)
  );
  const total = filtered.reduce((s, e) => s + e.amount, 0);
  const byCategory = {};
  filtered.forEach((e) => {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  });
  const categoryRows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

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
      category: e.category || 'Other',
      description: e.description || '',
      notes: e.notes || '',
      job: e.job || '',
      billToClient: !!e.billToClient,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    setSaving(true);
    setError('');
    const payload = { ...form, amount: Number(form.amount), job: form.job || null, billToClient: form.job ? !!form.billToClient : false };
    try {
      if (editingId) {
        await api.put(`/expenses/${editingId}`, payload);
        toast.success('Expense updated');
      } else {
        const saved = await postOrQueue('/expenses', payload, `Expense: ${payload.description || payload.category} - KES ${payload.amount}`);
        toast.success(saved.queued ? 'No signal - saved on this phone, it will sync when you are online' : 'Expense added');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this expense?')) return;
    try {
      setExpenses((list) => list.filter((x) => x._id !== id)); // disappears instantly
      await api.delete(`/expenses/${id}`);
      toast.success('Expense deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense');
      load(); // put it back if the delete failed
    }
  };

  const handleExport = () => {
    const headers = ['Date', 'Category', 'Description', 'Amount', 'Notes'];
    const rows = filtered.map((e) => [formatDate(e.date), e.category, e.description || '', e.amount, e.notes || '']);
    downloadCSV(`expenses-${today()}.csv`, headers, rows);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 flex-wrap">
          <select className="input max-w-[160px]" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
            <option value="all">All Time</option>
          </select>
          <select className="input max-w-[200px]" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="btn-secondary flex items-center gap-1.5">
            <Download size={15} /> Export CSV
          </button>
          <button onClick={openAdd} className="btn-primary flex items-center gap-1.5">
            <Plus size={16} /> Add Expense
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">Total Expenses</div>
          <div className="text-2xl font-bold text-red-600">{formatKES(total)}</div>
          <div className="text-xs text-slate-400 mt-1">{filtered.length} record(s)</div>
        </div>
        <div className="card md:col-span-2">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2">By Category</div>
          {categoryRows.length === 0 ? (
            <div className="text-sm text-slate-400">No expenses in this view.</div>
          ) : (
            <div className="space-y-1.5">
              {categoryRows.map(([name, amt]) => (
                <div key={name} className="flex items-center gap-3 text-sm">
                  <div className="w-36 text-slate-600 truncate">{name}</div>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-500" style={{ width: `${total ? (amt / total) * 100 : 0}%` }} />
                  </div>
                  <div className="w-28 text-right font-medium text-ink-800">{formatKES(amt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-400">
        Fares you pay on visits are already counted on the Dashboard (net of reimbursements), so there is no need to enter them here.
      </p>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <div className="card text-center py-10 text-slate-400">
          <Receipt className="mx-auto mb-2" />
          No expenses recorded for this view.
        </div>
      ) : (
        <div className="card p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Job</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visible).map((e) => (
                <tr key={e._id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(e.date)}</td>
                  <td className="py-2.5 px-4 text-ink-800">{e.category}</td>
                  <td className="py-2.5 px-4 text-slate-600">{e.description || '-'}</td>
                  <td className="py-2.5 px-4 text-slate-500">
                    {e.job ? (jobs.find((x) => x._id === e.job) ? jobLabel(jobs.find((x) => x._id === e.job)) : 'Removed job') : 'General'}
                    {e.job && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {e.billToClient && <span className="badge bg-blue-50 text-blue-700" data-expense-billed="1">On client's bill</span>}
                        {coveredOf(e) <= 0 ? (
                          <span className="badge bg-slate-100 text-slate-500">Not covered</span>
                        ) : coveredOf(e) < e.amount ? (
                          <span className="badge bg-amber-50 text-amber-700">Partly covered ({formatKES(coveredOf(e))})</span>
                        ) : (
                          <span className="badge bg-green-50 text-green-700">Covered</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-red-600">{formatKES(e.amount)}</td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {!e.job && (
                      <button onClick={() => openAttach(e)} className="text-xs font-semibold text-brand-600 mr-3" data-expense-addjob="1">
                        Add to job
                      </button>
                    )}
                    {e.job && coveredOf(e) < e.amount && (
                      <button onClick={() => openCover(e)} className="text-xs font-semibold text-green-700 mr-3" data-expense-cover="1">
                        Allocate money
                      </button>
                    )}
                    <button onClick={() => openEdit(e)} className="text-slate-400 hover:text-brand-600 mr-3">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => handleDelete(e._id)} className="text-slate-300 hover:text-red-500">
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        {filtered.length > visible && (
          <div className="p-3 text-center border-t border-slate-100">
            <button className="btn-secondary" onClick={() => setVisible(visible + 50)}>
              Show more ({filtered.length - visible} left)
            </button>
          </div>
        )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Expense' : 'Add Expense'}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input required type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Amount</label>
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
            <label className="label">Description</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Drill bits, airtime bundle" />
            {form.job && form.billToClient && <div className="text-xs text-slate-400 mt-1">The client sees this description on his balance statement.</div>}
          </div>
                    <div>
            <label className="label">For a job? (optional)</label>
            <select
              className="input"
              value={form.job || ''}
              disabled={!!editingId && coveredOf({ _id: editingId }) > 0}
              onChange={(e) => setForm({ ...form, job: e.target.value, billToClient: e.target.value ? (form.job ? form.billToClient : true) : false })}
            >
              <option value="">General expense (not for one job)</option>
              {jobs.map((j) => <option key={j._id} value={j._id}>{jobLabel(j)}</option>)}
            </select>
            {!!editingId && coveredOf({ _id: editingId }) > 0 && <div className="text-xs text-slate-400 mt-1">Payments already cover this expense, so it stays on its job.</div>}
          </div>
          {form.job && (
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" className="mt-0.5" checked={!!form.billToClient} onChange={(e) => setForm({ ...form, billToClient: e.target.checked })} data-expense-bill="1" />
              <span>The client pays this back - show it on his statement and unpaid balance report (untick if it is your own cost)</span>
            </label>
          )}
          <div>
            <label className="label">Notes (optional)</label>
            <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <button disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Expense'}
          </button>
        </form>
      </Modal>

      <Modal open={!!attachFor} onClose={() => setAttachFor(null)} title="Add expense to a job">
        {attachFor && (
          <div className="space-y-3">
            {popError && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{popError}</div>}
            <div className="text-sm text-slate-600">{attachFor.description || attachFor.category} - {formatKES(attachFor.amount)}</div>
            <div>
              <label className="label">Job</label>
              <select className="input" value={attach.job} onChange={(e) => setAttach({ ...attach, job: e.target.value })} data-attach-job="1">
                <option value="">Select a job...</option>
                {jobs.map((j) => <option key={j._id} value={j._id}>{jobLabel(j)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Description the client will see</label>
              <input className="input" value={attach.description} onChange={(e) => setAttach({ ...attach, description: e.target.value })} placeholder="e.g. 20 m cable, 10 cable ties" />
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" className="mt-0.5" checked={!!attach.billToClient} onChange={(e) => setAttach({ ...attach, billToClient: e.target.checked })} />
              <span>The client pays this back - show it on his statement and unpaid balance report</span>
            </label>
            <button type="button" disabled={!attach.job || working} onClick={submitAttach} className="btn-primary w-full" data-attach-submit="1">
              {working ? 'Saving...' : 'Add to job'}
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!coverFor} onClose={() => setCoverFor(null)} title="Allocate money to this expense">
        {coverFor && (
          <div className="space-y-3">
            {popError && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{popError}</div>}
            <div className="text-sm text-slate-600">
              {coverFor.description || coverFor.category} - {formatKES(coverFor.amount)} (still to cover {formatKES(Math.max(0, coverFor.amount - coveredOf(coverFor)))})
            </div>
            <div>
              <label className="label">Payment with money left</label>
              <select className="input" value={payId} onChange={(e) => pickPayment(e.target.value)} data-cover-payment="1">
                <option value="">Select a payment...</option>
                {withMoneyLeft.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.mpesaTransaction?.transactionCode || p.method} - {formatKES(p.unallocated)} left ({formatDate(p.receivedDate)})
                  </option>
                ))}
              </select>
              {withMoneyLeft.length === 0 && <div className="text-xs text-slate-400 mt-1">No payment has money left. Add the payment first, then come back.</div>}
            </div>
            <div>
              <label className="label">Amount to use (KES)</label>
              <input type="number" min="0" step="any" className="input" value={coverAmount} disabled={!payId} onChange={(e) => setCoverAmount(e.target.value)} />
            </div>
            <button type="button" disabled={!payId || !(Number(coverAmount) > 0) || working} onClick={submitCover} className="btn-primary w-full" data-cover-submit="1">
              {working ? 'Saving...' : 'Allocate money'}
            </button>
            <div className="text-xs text-slate-400">This does not change what the client has paid for the job.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}