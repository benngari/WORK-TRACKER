import { useEffect, useState } from 'react';
import { Plus, Smartphone, Link2, Upload, Wallet, Trash2 } from 'lucide-react';
import api from '../api/axios';
import { useSearchParams } from 'react-router-dom';
import { compressImage } from '../utils/compressImage.js';
import { TableSkeleton } from '../components/Skeletons.jsx';
import Modal from '../components/Modal.jsx';
import { formatKES, formatDate, siteLabel, toNairobiInput, fromNairobiInput } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { parseMessage, postChain, newObjectId } from '../utils/offlineQueue.js';

export default function MpesaPayments() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [manualPayments, setManualPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [allocateModalOpen, setAllocateModalOpen] = useState(false);
  const [activeTx, setActiveTx] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  // opened from a home-screen shortcut (?new=1)
  useEffect(() => {
    if (searchParams.get('new')) {
      setPasteModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, []);

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/mpesa'), api.get('/payments')])
      .then(([tx, payments]) => {
        setTransactions(tx.data);
        // Manual payments are Payment records with no linked M-PESA transaction
        setManualPayments(payments.data.filter((p) => !p.mpesaTransaction));
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (t) => {
    const allocated = Number(t.allocatedAmount) || 0;
    const warning = allocated > 0
      ? ` It is allocated to jobs (${formatKES(allocated)}); those allocations will be removed too.`
      : '';
    if (!window.confirm(`Delete M-PESA transaction ${t.transactionCode || ''} for ${formatKES(t.amount)}?${warning}`)) return;
    try {
      setTransactions((list) => list.filter((x) => x._id !== t._id)); // disappears instantly
      await api.delete(`/mpesa/${t._id}`);
      toast.success('Transaction deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete transaction');
      load(); // put it back if the delete failed
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end gap-2">
        <button onClick={() => setManualModalOpen(true)} className="btn-secondary flex items-center gap-1.5">
          <Wallet size={16} /> Add Manual Payment
        </button>
        <button onClick={() => setPasteModalOpen(true)} className="btn-primary flex items-center gap-1.5">
          <Plus size={16} /> Add M-PESA Payment
        </button>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-900 mb-2">M-PESA Transactions</h2>
        {loading ? (
          <TableSkeleton rows={4} />
        ) : transactions.length === 0 ? (
          <div className="card text-center py-10 text-slate-400">
            <Smartphone className="mx-auto mb-2" />
            No M-PESA transactions yet. Paste a confirmation message to get started.
          </div>
        ) : (
          <div className="card p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Sender</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Unallocated</th>
                  <th className="py-2.5 px-4"></th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t._id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 px-4 font-mono text-xs text-ink-800">{t.transactionCode || '-'}</td>
                    <td className="py-2.5 px-4 font-medium text-ink-900">{formatKES(t.amount)}</td>
                    <td className="py-2.5 px-4 text-slate-600">{t.sender || '-'}</td>
                    <td className="py-2.5 px-4 text-slate-600">{formatDate(t.transactionDate)}</td>
                    <td className="py-2.5 px-4 text-amber-600 font-medium">{formatKES(t.unallocatedAmount)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        {t.unallocatedAmount > 0 && (
                          <button
                            onClick={() => { setActiveTx(t); setAllocateModalOpen(true); }}
                            className="text-brand-600 text-xs font-medium flex items-center gap-1"
                          >
                            <Link2 size={13} /> Allocate
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(t)}
                          className="text-red-500 hover:text-red-700 text-xs font-medium flex items-center gap-1"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-900 mb-2">Other Payments (Cash, Bank Transfer, etc.)</h2>
        {loading ? (
          <TableSkeleton rows={4} />
        ) : manualPayments.length === 0 ? (
          <div className="card text-center py-10 text-slate-400">
            <Wallet className="mx-auto mb-2" />
            No manual payments recorded yet.
          </div>
        ) : (
          <div className="card p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Reference</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Unallocated</th>
                </tr>
              </thead>
              <tbody>
                {manualPayments.map((p) => (
                  <tr key={p._id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 px-4 text-ink-800">{p.method}</td>
                    <td className="py-2.5 px-4 font-medium text-ink-900">{formatKES(p.amount)}</td>
                    <td className="py-2.5 px-4 text-slate-600">{p.reference || '-'}</td>
                    <td className="py-2.5 px-4 text-slate-600">{formatDate(p.receivedDate)}</td>
                    <td className="py-2.5 px-4 text-amber-600 font-medium">{formatKES(p.unallocated)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2 text-xs text-slate-400 border-t border-slate-100">
              Allocate these to jobs from the job's Payments tab, or from a job's page directly.
            </div>
          </div>
        )}
      </div>

      <PasteParseModal open={pasteModalOpen} onClose={() => setPasteModalOpen(false)} onSaved={load} />
      <ManualPaymentModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} onSaved={load} />
      {activeTx && (
        <AllocateModal
          open={allocateModalOpen}
          onClose={() => setAllocateModalOpen(false)}
          tx={activeTx}
          onSaved={load}
        />
      )}
    </div>
  );
}

function ManualPaymentModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [method, setMethod] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setMethod('Cash');
    setAmount('');
    setReceivedDate(new Date().toISOString().slice(0, 10));
    setReference('');
    setNotes('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/payments', { method, amount: Number(amount), receivedDate, reference, notes });
      toast.success('Payment recorded');
      onSaved();
      onClose();
      reset();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={() => { onClose(); reset(); }} title="Add Manual Payment">
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
        <div>
          <label className="label">Method</label>
          <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>Cash</option>
            <option>Bank Transfer</option>
            <option>Other</option>
          </select>
        </div>
        <div>
          <label className="label">Amount</label>
          <input required type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label">Date Received</label>
          <input required type="date" className="input" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Reference (optional)</label>
          <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. cheque number, bank ref" />
        </div>
        <div>
          <label className="label">Notes (optional)</label>
          <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Saving...' : 'Save Payment'}</button>
      </form>
    </Modal>
  );
}

function PasteParseModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [offlineNote, setOfflineNote] = useState('');
  const [step, setStep] = useState('paste'); // paste -> review
  const [message, setMessage] = useState('');
  const [parsed, setParsed] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [proofFile, setProofFile] = useState(null);

  const reset = () => {
    setStep('paste');
    setMessage('');
    setParsed(null);
    setDuplicate(null);
    setError('');
    setProofFile(null);
  };

  const handleParse = async () => {
    setParsing(true);
    setError('');
    try {
      const result = await parseMessage(message);
      if (result.queuedDuplicate) {
        setError('This message is already saved on this phone and waiting to sync.');
        return;
      }
      setParsed(result.parsed);
      setDuplicate(result.duplicate);
      setOfflineNote(result.offline ? 'No signal: your phone read the message. It will be checked for duplicates when it syncs.' : '');
      setStep('review');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to parse message');
    } finally {
      setParsing(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const txId = newObjectId();
      const outcome = await postChain([
        {
          url: '/mpesa',
          body: {
            _id: txId,
            transactionCode: parsed.transactionCode,
            amount: parsed.amount,
            sender: parsed.sender,
            transactionDate: parsed.transactionDate,
            mpesaBalance: parsed.mpesaBalance,
            originalMessage: parsed.originalMessage,
            parsedSuccessfully: parsed.parsedSuccessfully,
          },
          label: `M-PESA ${parsed.transactionCode} - KES ${parsed.amount}`,
        },
        {
          url: '/payments',
          body: {
            _id: newObjectId(),
            method: 'M-PESA',
            mpesaTransaction: txId,
            amount: parsed.amount,
            receivedDate: parsed.transactionDate || new Date().toISOString(),
          },
          label: `Payment for ${parsed.transactionCode}`,
        },
      ]);

      if (outcome.queued) {
        toast.success(proofFile ? 'No signal - saved on this phone. Add the proof photo later, when you are online.' : 'No signal - saved on this phone, it will sync when you are online');
      } else if (proofFile) {
        const formData = new FormData();
        formData.append('file', proofFile);
        formData.append('category', 'M-PESA Proof');
        const { data: doc } = await api.post('/documents/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        await api.put(`/mpesa/${txId}`, { proofDocument: { url: doc.url, publicId: doc.publicId } });
      }

      onSaved();
      onClose();
      reset();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={() => { onClose(); reset(); }} title="Add M-PESA Payment" wide>
      {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2 mb-3">{error}</div>}
      {offlineNote && <div className="text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2 mb-3">{offlineNote}</div>}

      {step === 'paste' && (
        <div className="space-y-3">
          <label className="label">Paste the M-PESA confirmation message</label>
          <textarea
            className="input font-mono text-xs"
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder='e.g. "Confirmed. You have received Ksh3,000.00 from TENDE B2C 0722123456 on 15/7/26 at 7:24 AM. New M-PESA balance is Ksh12,450.00."'
          />
          <button onClick={handleParse} disabled={parsing || !message.trim()} className="btn-primary w-full">
            {parsing ? 'Parsing...' : 'Parse Message'}
          </button>
        </div>
      )}

      {step === 'review' && parsed && (
        <div className="space-y-3">
          {duplicate && (
            <div className="text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              A transaction with this code was already recorded - check for duplicates before saving.
            </div>
          )}
          {!parsed.parsedSuccessfully && (
            <div className="text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              Some fields couldn't be auto-detected. Please review and correct them below.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Transaction Code</label>
              <input className="input" value={parsed.transactionCode || ''} onChange={(e) => setParsed({ ...parsed, transactionCode: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <label className="label">Amount</label>
              <input type="number" className="input" value={parsed.amount || ''} onChange={(e) => setParsed({ ...parsed, amount: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label">Sender</label>
              <input className="input" value={parsed.sender || ''} onChange={(e) => setParsed({ ...parsed, sender: e.target.value })} />
            </div>
            <div>
              <label className="label">Date/Time</label>
              <input
                type="datetime-local"
                className="input"
                value={toNairobiInput(parsed.transactionDate)}
                onChange={(e) => setParsed({ ...parsed, transactionDate: fromNairobiInput(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">M-PESA Balance</label>
              <input type="number" className="input" value={parsed.mpesaBalance || ''} onChange={(e) => setParsed({ ...parsed, mpesaBalance: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="label">Attach Screenshot / Proof (optional)</label>
            <label className="btn-secondary flex items-center gap-1.5 cursor-pointer w-fit">
              <Upload size={15} /> {proofFile ? proofFile.name : 'Choose file'}
              <input type="file" className="hidden" onChange={(e) => compressImage(e.target.files[0]).then(setProofFile)} />
            </label>
          </div>
          <div>
            <label className="label">Original Message</label>
            <textarea className="input font-mono text-xs" rows={3} value={parsed.originalMessage} readOnly />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setStep('paste')} className="btn-secondary flex-1">Back</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function suggestJobs(jobs, tx) {
  const amount = Number((tx && (tx.amount || tx.unallocatedAmount)) || 0);
  const words = String((tx && tx.sender) || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  return (jobs || [])
    .filter((j) => (j.outstanding || 0) > 0)
    .map((j) => {
      let score = 0;
      const why = [];
      if (amount > 0 && j.outstanding === amount) {
        score += 4;
        why.push('same as the amount owed');
      } else if (amount > 0 && j.rate > 0 && amount % j.rate === 0 && amount <= j.outstanding) {
        score += 2;
        why.push(`${amount / j.rate} day(s) at the rate`);
      }
      const names = `${(j.client && j.client.name) || ''} ${(j.client && j.client.contactPerson) || ''}`.toLowerCase();
      if (words.some((w) => names.includes(w))) {
        score += 3;
        why.push('name matches the sender');
      }
      return { job: j, score, why };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || b.job.outstanding - a.job.outstanding)
    .slice(0, 3);
}

function AllocateModal({ open, onClose, tx, onSaved }) {
  const [jobs, setJobs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [amount, setAmount] = useState(0);
  const [allocationType, setAllocationType] = useState('Payment');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    api.get('/jobs').then((res) => setJobs(res.data));
    api.get('/payments').then((res) => {
      setPayments(res.data);
      const match = res.data.find((p) => p.mpesaTransaction?._id === tx._id);
      if (match) setAmount(match.unallocated);
    });
  }, [open, tx]);

  const handleAllocate = async () => {
    setSaving(true);
    setError('');
    try {
      const payment = payments.find((p) => p.mpesaTransaction?._id === tx._id);
      if (!payment) throw new Error('No payment record found for this transaction');
      await api.post(`/payments/${payment._id}/allocate`, { jobId: selectedJob, amount, allocationType });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to allocate');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Allocate ${formatKES(tx.unallocatedAmount)}`}>
      {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2 mb-3">{error}</div>}
      <div className="space-y-3">
        <div>
          <label className="label">Job</label>
          {suggestJobs(jobs, tx).length > 0 && (
            <div data-job-suggestions="1" className="mb-2 space-y-1">
              <div className="text-xs text-slate-400">Suggested - tap to choose</div>
              {suggestJobs(jobs, tx).map((s) => (
                <button
                  key={s.job._id}
                  type="button"
                  onClick={() => {
                    setSelectedJob(s.job._id);
                    setAmount(Math.min(Number(tx.unallocatedAmount ?? tx.amount) || 0, s.job.outstanding));
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${selectedJob === s.job._id ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}
                >
                  <div className="font-medium text-ink-900">{s.job.client?.name} - {siteLabel(s.job.site)}</div>
                  <div className="text-xs text-slate-500">{formatKES(s.job.outstanding)} owed - {s.why.join(', ')}</div>
                </button>
              ))}
            </div>
          )}
          <select className="input" value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}>
            <option value="">Select job...</option>
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.client?.name} - {siteLabel(j.site)} ({formatKES(j.outstanding)} owed)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">This money is for</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAllocationType('Payment')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                allocationType === 'Payment' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Job Payment
            </button>
            <button
              type="button"
              onClick={() => setAllocationType('Fare')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                allocationType === 'Fare' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Fare / Transport
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Fare reimbursements are tracked separately and never count toward the job's callout payment total.
          </p>
        </div>
        <div>
          <label className="label">Amount to Allocate</label>
          <input type="number" className="input" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
        <button onClick={handleAllocate} disabled={saving || !selectedJob} className="btn-primary w-full">
          {saving ? 'Allocating...' : 'Allocate to Job'}
        </button>
      </div>
    </Modal>
  );
}