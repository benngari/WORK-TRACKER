import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Upload, FileText, Link2, File as FileIcon, Pencil, Copy, X } from 'lucide-react';
import api from '../api/axios';
import SiteLocationCard from '../components/SiteLocationCard.jsx';
import { useSiteNames } from '../utils/useSiteNames.js';
import JobExpensesTab from '../components/JobExpensesTab.jsx';
import JobHistoryTab from '../components/JobHistoryTab.jsx';
import WorkedTodayButton from '../components/WorkedToday.jsx';
import QuoteInvoiceButton from '../components/QuoteInvoiceButton.jsx';
import { postOrQueue, parseMessage, postChain, newObjectId } from '../utils/offlineQueue.js';
import { compressImage } from '../utils/compressImage.js';
import { DetailSkeleton, RowsSkeleton } from '../components/Skeletons.jsx';
import Modal from '../components/Modal.jsx';
import QuickCashAdd from '../components/QuickCashAdd.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatKES, formatDate, siteLabel, getThumbnailUrl, toNairobiInput, fromNairobiInput } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';

const tabs = ['Overview', 'Attendance', 'Payments', 'Expenses', 'Documents', 'Notes', 'History'];
const UNDO_WINDOW_MS = 5000;

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [job, setJob] = useState(null);
  const [tab, setTab] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [editJobOpen, setEditJobOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);

  const load = () => {
    setLoading(true);
    api.get(`/jobs/${id}`).then((res) => setJob(res.data)).finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  const handleTrash = async () => {
    if (!confirm('Move this job to Trash? Its documents will move with it. You can restore both later from the Trash page.')) return;
    try {
      await api.delete(`/jobs/${job._id}`);
      toast.success('Job moved to Trash');
      navigate('/jobs');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete job');
    }
  };

  if (loading) return <DetailSkeleton />;
  if (!job) return <div className="text-sm text-red-500">Job not found.</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/jobs')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-ink-900">
          <ArrowLeft size={16} /> Back to Jobs
        </button>
        <div className="flex items-center gap-4">
          <WorkedTodayButton job={job} onDone={load} />
          <QuoteInvoiceButton job={job} />
          <button onClick={() => setEditJobOpen(true)} className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700">
            <Pencil size={15} /> Edit Job
          </button>
          <button onClick={() => setRepeatOpen(true)} className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700">
            <Copy size={15} /> Duplicate
          </button>
          <button onClick={handleTrash} className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700">
            <Trash2 size={15} /> Move to Trash
          </button>
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-lg font-bold text-ink-900">
              {job.client?.name} - {siteLabel(job.site)}
              {(job.extraSites || []).length > 0 && (
                <span className="text-slate-400 font-normal text-sm"> +{job.extraSites.length} more site{job.extraSites.length > 1 ? 's' : ''}</span>
              )}
            </div>
            <div className="text-sm text-slate-500">{job.jobCardRef || 'No job card ref'} | {job.jobType || 'Job'}</div>
          </div>
          <StatusBadge status={job.paymentStatus} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-4">
          <Metric label="Callouts" value={job.attendanceCount} />
          <Metric label={job.expectedPaymentOverride != null ? 'Expected (agreed total)' : 'Expected'} value={formatKES(job.expected)} />
          <Metric label="Paid" value={formatKES(job.paid)} accent="text-brand-600" />
          <Metric label="Outstanding" value={formatKES(job.outstanding)} accent="text-amber-600" />
          <Metric label="Fare Received" value={formatKES(job.fareReceived)} accent="text-blue-600" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
          {['Job Created', 'Attended', 'Payment Due', 'Matched', 'Paid'].map((step, i) => (
            <div key={step} className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full ${
                (step === 'Job Created') ||
                (step === 'Attended' && job.attendanceCount > 0) ||
                (step === 'Payment Due' && job.paymentDueDate) ||
                (step === 'Matched' && job.paid > 0) ||
                (step === 'Paid' && job.paymentStatus === 'Paid')
                  ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-400'
              }`}>{step}</span>
              {i < 4 && <span className="text-slate-300">{'->'}</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-ink-900'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Overview' && <OverviewTab job={job} />}
      {tab === 'Overview' && <SiteLocationCard site={job.site} onSaved={load} />}
      {tab === 'Attendance' && <AttendanceTab job={job} onChange={load} />}
      {tab === 'Payments' && <PaymentsTab job={job} onChange={load} />}
      {tab === 'Expenses' && <JobExpensesTab job={job} onChange={load} />}
      {tab === 'History' && <JobHistoryTab job={job} />}
      {tab === 'Documents' && <DocumentsTab job={job} onChange={load} />}
      {tab === 'Notes' && <NotesTab job={job} onChange={load} />}

      <EditJobModal open={editJobOpen} onClose={() => setEditJobOpen(false)} job={job} onSaved={load} />
      {repeatOpen && (
        <RepeatJobModal
          job={job}
          onClose={() => setRepeatOpen(false)}
          onDone={(newJobId) => navigate(`/jobs/${newJobId}`)}
        />
      )}
    </div>
  );
}

function RepeatJobModal({ job, onClose, onDone }) {
  const toast = useToast();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [fare, setFare] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data: newJob } = await api.post('/jobs', {
        client: job.client?._id,
        site: job.site?._id,
        jobCardRef: job.jobCardRef,
        jobType: job.jobType,
        description: job.description,
        status: 'Completed', // repeat job
        rate: job.rate,
        paymentDueDate: '',
      });
      await api.post('/attendance', { job: newJob._id, date, rate: job.rate, fare });
      toast.success('Job repeated');
      onClose();
      onDone(newJob._id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to repeat job');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="Duplicate This Job">
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
        <div className="text-sm text-slate-500">
          Creates a new job for <span className="font-medium text-ink-800">{job.client?.name} - {siteLabel(job.site)}</span> with the same rate ({formatKES(job.rate)}) and job details.
        </div>
        <div>
          <label className="label">Date of Visit</label>
          <input required type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Fare (KES)</label>
          <input type="number" className="input" value={fare} onChange={(e) => setFare(Number(e.target.value))} />
        </div>
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Creating...' : 'Create Duplicate Job'}</button>
      </form>
    </Modal>
  );
}

function Metric({ label, value, accent = 'text-ink-900' }) {
  return (
    <div>
      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{label}</div>
      <div className={`text-lg font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function EditJobModal({ open, onClose, job, onSaved }) {
  const toast = useToast();
  const [clients, setClients] = useState([]);
  const [sites, setSites] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !job) return;
    setForm({
      client: job.client?._id || '',
      site: job.site?._id || '',
      jobCardRef: job.jobCardRef || '',
      jobType: job.jobType || '',
      description: job.description || '',
      status: job.status || 'Open',
      rate: job.rate,
      paymentDueDate: job.paymentDueDate ? job.paymentDueDate.slice(0, 10) : '',
      payMode: job.expectedPaymentOverride != null ? 'whole' : 'day',
      extraSites: (job.extraSites || []).map((s) => String((s && s._id) || s)),
      multiSiteMode: job.multiSiteMode || 'oneDay',
      expectedPaymentOverride: job.expectedPaymentOverride ?? '',
    });
    setError('');
    Promise.all([api.get('/clients'), api.get('/sites')]).then(([c, s]) => {
      setClients(c.data);
      setSites(s.data);
    });
  }, [open, job]);

  if (!form) return null;

  const clientSites = sites.filter((s) => s.client?._id === form.client);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { payMode, ...jobFields } = form;
      await api.put(`/jobs/${job._id}`, {
        ...jobFields,
        expectedPaymentOverride:
          payMode === 'whole' && form.expectedPaymentOverride !== '' ? Number(form.expectedPaymentOverride) : null,
      });
      toast.success('Job updated');
      onClose();
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update job');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Job" wide>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Client</label>
            <select
              required
              className="input"
              value={form.client}
              onChange={(e) => setForm({ ...form, client: e.target.value, site: '', extraSites: [] })}
            >
              <option value="">Select client...</option>
              {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Site</label>
            <select required className="input" value={form.site} onChange={(e) => setForm({ ...form, site: e.target.value })} disabled={!form.client}>
              <option value="">Select site...</option>
              {clientSites.map((s) => <option key={s._id} value={s._id}>{siteLabel(s)}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Job Card / Reference</label>
            <input className="input" value={form.jobCardRef} onChange={(e) => setForm({ ...form, jobCardRef: e.target.value })} />
          </div>
          <div>
            <label className="label">Job Type</label>
            <input className="input" value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option>Open</option>
              <option>In Progress</option>
              <option>Completed</option>
              <option>Cancelled</option>
            </select>
          </div>
          <div>
            <label className="label">Rate (KES/callout)</label>
            <input type="number" className="input" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Payment Due Date</label>
            <input type="date" className="input" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} />
          </div>
        </div>
                        {form.client && clientSites.filter((s) => s._id !== form.site).length > 0 && (
            <div>
              <label className="label">Other sites covered by this job (optional)</label>
              <div className="space-y-1 max-h-32 overflow-y-auto border border-slate-200 rounded-lg p-2">
                {clientSites.filter((s) => s._id !== form.site).map((s) => (
                  <label key={s._id} className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={(form.extraSites || []).includes(s._id)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          extraSites: e.target.checked
                            ? [...(form.extraSites || []), s._id]
                            : (form.extraSites || []).filter((x) => x !== s._id),
                        })
                      }
                    />
                    {siteLabel(s)}
                  </label>
                ))}
              </div>
              {(form.extraSites || []).length > 0 && (
                <div className="mt-2">
                  <label className="label">When you visit several of these sites in one day, count it as</label>
                  <select className="input" value={form.multiSiteMode || 'oneDay'} onChange={(e) => setForm({ ...form, multiSiteMode: e.target.value })}>
                    <option value="oneDay">One day (one rate for the whole day)</option>
                    <option value="perSite">One day for each site</option>
                  </select>
                  <p className="text-xs text-slate-400 mt-1">You can still change this each time you record a visit.</p>
                </div>
              )}
            </div>
          )}

          <div>
          <label className="label">How is this job paid?</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, payMode: 'day' })}
              className={`flex-1 py-2 rounded-lg text-sm font-medium border ${form.payMode !== 'whole' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              Per day (days x rate)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, payMode: 'whole' })}
              className={`flex-1 py-2 rounded-lg text-sm font-medium border ${form.payMode === 'whole' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              Whole job (one total)
            </button>
          </div>
          {form.payMode === 'whole' && (
            <div className="mt-3">
              <label className="label">Agreed total for the whole job (KES)</label>
              <input
                type="number"
                min="0"
                className="input"
                value={form.expectedPaymentOverride}
                onChange={(e) => setForm({ ...form, expectedPaymentOverride: e.target.value })}
                placeholder="e.g. 5000"
              />
              <p className="text-xs text-slate-400 mt-1">
                By day rate this is {job.attendanceCount || 0} x {formatKES(form.rate)} = {formatKES((job.attendanceCount || 0) * form.rate)}.
                The agreed total replaces that, even if it does not divide evenly by the days worked.
              </p>
            </div>
          )}
        </div>
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Saving...' : 'Save Changes'}</button>
      </form>
    </Modal>
  );
}

function OverviewTab({ job }) {
  const overviewSiteNames = useSiteNames();
  return (
    <div className="card space-y-3 text-sm">
      <Row label="Description" value={job.description || '-'} />
      <Row label="Job Rate" value={formatKES(job.rate)} />
      {(job.extraSites || []).length > 0 && (
        <>
          <Row label="Other sites" value={job.extraSites.map((s) => overviewSiteNames(s)).join(', ')} />
          <Row label="Several sites in one day" value={job.multiSiteMode === 'perSite' ? 'Counted as one day for each site' : 'Counted as one day'} />
        </>
      )}
      <Row label="Spent on this job" value={formatKES(job.expensesTotal || 0)} />
      <Row label="Expenses covered by payments" value={formatKES((job.allocations || []).filter((a) => a.allocationType === 'Expense').reduce((s, a) => s + a.amount, 0))} />
      <Row label="Received less expenses" value={formatKES((job.paid || 0) + (job.allocations || []).filter((a) => a.allocationType === 'Expense').reduce((s, a) => s + a.amount, 0) - (job.expensesTotal || 0))} />
      <Row
        label="Payment basis"
        value={job.expectedPaymentOverride != null ? `Whole job - agreed total ${formatKES(job.expectedPaymentOverride)}` : 'Per day (days x rate)'}
      />
      <Row label="Fares spent / reimbursed" value={`${formatKES(faresSpent(job))} / ${formatKES(job.fareReceived || 0)}`} />
      <Row label="Status" value={job.status} />
      <Row label="Payment Due Date" value={formatDate(job.paymentDueDate)} />
      <Row
        label="Paid on"
        value={
          (job.allocations || [])
            .filter((a) => (a.allocationType || 'Payment') === 'Payment' && a.payment && a.payment.receivedDate)
            .sort((a, b) => new Date(a.payment.receivedDate) - new Date(b.payment.receivedDate))
            .map((a) => `${formatDate(a.payment.receivedDate)} (${formatKES(a.amount)})`)
            .join(', ') || '-'
        }
      />
      <Row label="Created" value={formatDate(job.createdAt)} />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between border-b border-slate-50 pb-2 last:border-0">
      <span className="text-slate-400">{label}</span>
      <span className="text-ink-800 font-medium text-right">{value}</span>
    </div>
  );
}

// Deletes with a 5-second Undo window instead of firing immediately: the row
// hides right away, but the real API delete is delayed and can be cancelled.
// Also supports adding multiple attendance dates in one go ("bulk mode"),
// for jobs visited on several (possibly non-consecutive) days.
function AttendanceTab({ job, onChange }) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [form, setForm] = useState(emptyAttendanceForm(job.rate));
  const [bulkDates, setBulkDates] = useState(['']);
  const [fareNeeded, setFareNeeded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingDeleteIds, setPendingDeleteIds] = useState(new Set());
  // jobs that cover several sites: which sites were visited, and whether that counts as one day or one day per site
  const siteNames = useSiteNames();
  const jobSiteIds = Array.from(
    new Set([job.site && (job.site._id || job.site), ...(job.extraSites || [])].filter(Boolean).map((s) => String((s && s._id) || s)))
  );
  const hasExtraSites = jobSiteIds.length > 1;
  const [visitedSites, setVisitedSites] = useState([]);
  const [siteMode, setSiteMode] = useState(job.multiSiteMode || 'oneDay');

  // several fares for one visit: the parts are kept in fareLegs, fare is always their total
  const updateLegs = (fn) =>
    setForm((f) => {
      const legs = fn(f.fareLegs || []);
      return { ...f, fareLegs: legs, fare: sumLegs(legs) };
    });
  const setFareLeg = (i, patch) => updateLegs((legs) => legs.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const addFareLeg = () => updateLegs((legs) => [...legs, { amount: '', note: '' }]);
  // usual trips saved in Settings: one tap adds a fare part
  const [fareTrips, setFareTrips] = useState([]);
  useEffect(() => {
    api.get('/settings').then((res) => setFareTrips(res.data.fareTrips || [])).catch(() => {});
  }, []);
  const addTrip = (t) => updateLegs((legs) => [...legs.filter((l) => !(l.amount === '' && !l.note)), { amount: t.amount, note: t.label }]);
  const removeFareLeg = (i) => updateLegs((legs) => legs.filter((_, j) => j !== i));

  // one record for the day, or one record for each site visited - depending on how you want to count it
  const recordsFor = (base) => {
    if (!hasExtraSites) return [base];
    const picked = visitedSites.length ? visitedSites : [jobSiteIds[0]];
    if (picked.length === 1 || siteMode === 'oneDay') return [{ ...base, sites: picked }];
    return picked.map((siteId, i) => ({ ...base, sites: [siteId], fare: i === 0 ? base.fare : 0, fareLegs: i === 0 ? base.fareLegs : [] }));
  };
  const timersRef = useRef({});

  useEffect(() => () => {
    Object.values(timersRef.current).forEach((t) => clearTimeout(t));
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setBulkMode(false);
    setForm(emptyAttendanceForm(job.rate));
    setVisitedSites(jobSiteIds);
    setSiteMode(job.multiSiteMode || 'oneDay');
    setBulkDates(['']);
    setFareNeeded(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditingId(a._id);
    setBulkMode(false);
    setForm({
      date: a.date ? a.date.slice(0, 10) : '',
      startTime: a.startTime || '',
      endTime: a.endTime || '',
      shift: a.shift || 'Day',
      rate: a.rate,
      fare: a.fare || 0,
      fareLegs: a.fareLegs && a.fareLegs.length ? a.fareLegs.map((l) => ({ amount: l.amount, note: l.note || '' })) : a.fare > 0 ? [{ amount: a.fare, note: '' }] : [],
      notes: a.notes || '',
    });
    setFareNeeded((a.fare || 0) > 0);
    setError('');
    setModalOpen(true);
  };

  const updateBulkDate = (index, value) => {
    setBulkDates((prev) => prev.map((d, i) => (i === index ? value : d)));
  };

  const addBulkDateField = () => setBulkDates((prev) => [...prev, '']);

  const removeBulkDateField = (index) => {
    setBulkDates((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    if (bulkMode) {
      const validDates = bulkDates.map((d) => d.trim()).filter(Boolean);
      if (validDates.length === 0) {
        setError('Add at least one date');
        setSaving(false);
        return;
      }
      try {
        for (const date of validDates) {
          const records = recordsFor({
            job: job._id,
            date,
            rate: form.rate,
            shift: form.shift,
            fare: fareNeeded ? sumLegs(cleanLegs(form.fareLegs)) || Number(form.fare) || 0 : 0,
            fareLegs: fareNeeded ? cleanLegs(form.fareLegs) : [],
            notes: form.notes,
          });
          for (const record of records) await postOrQueue('/attendance', record);
        }
        toast.success(`${validDates.length} attendance record${validDates.length > 1 ? 's' : ''} added`);
        setModalOpen(false);
        onChange();
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to save some attendance records');
      } finally {
        setSaving(false);
      }
      return;
    }

    const legsClean = fareNeeded ? cleanLegs(form.fareLegs) : [];
    const payload = { ...form, fare: fareNeeded ? sumLegs(legsClean) || Number(form.fare) || 0 : 0, fareLegs: legsClean };
    try {
      if (editingId) {
        await api.put(`/attendance/${editingId}`, payload);
        toast.success('Attendance updated');
      } else {
        const saved = { queued: false };
        for (const record of recordsFor({ ...payload, job: job._id })) {
          const result = await postOrQueue('/attendance', record, `Attendance ${payload.date || ''} - ${(job.client && job.client.name) || 'job'}`);
          if (result.queued) saved.queued = true;
        }
        toast.success(saved.queued ? 'No signal - saved on this phone, it will sync when you are online' : 'Attendance recorded');
      }
      setModalOpen(false);
      onChange();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (attId) => {
    if (!confirm('Delete this attendance record? This cannot be undone.')) return;
    setPendingDeleteIds((prev) => new Set(prev).add(attId)); // hide it right away
    try {
      await api.delete(`/attendance/${attId}`);
      toast.success('Attendance record deleted');
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete attendance');
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(attId);
        return next;
      });
    }
  };

  const visibleAttendance = (job.attendance || []).filter((a) => !pendingDeleteIds.has(a._id));

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button onClick={openAdd} className="btn-primary flex items-center gap-1.5 text-sm">
          <Plus size={15} /> Record Attendance
        </button>
      </div>
      <div className="card p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Time</th>
              <th className="py-2.5 px-4">Shift</th>
              {hasExtraSites && <th className="py-2.5 px-4">Sites</th>}
              <th className="py-2.5 px-4">Rate</th>
              <th className="py-2.5 px-4">Fare Needed?</th>
              <th className="py-2.5 px-4"></th>
            </tr>
          </thead>
          <tbody>
            {visibleAttendance.map((a) => (
              <tr key={a._id} className="border-b border-slate-50 last:border-0">
                <td className="py-2 px-4">{formatDate(a.date)}</td>
                <td className="py-2 px-4 text-slate-500">{a.startTime || '-'}{a.endTime ? ` - ${a.endTime}` : ''}</td>
                <td className="py-2 px-4 text-slate-500">{a.shift}</td>
                {hasExtraSites && (
                  <td className="py-2 px-4 text-slate-500">
                    {(a.sites && a.sites.length ? a.sites : [jobSiteIds[0]]).map((s) => siteNames(s)).join(', ')}
                  </td>
                )}
                <td className="py-2 px-4 text-slate-500">{formatKES(a.rate)}</td>
                <td className="py-2 px-4">
                  {a.fare > 0 ? (
                    <>
                      <span className="text-ink-800">Yes - {formatKES(a.fare)}</span>
                      {(a.fareLegs || []).length > 1 && (
                        <div data-fare-parts="1" className="text-xs text-slate-500">{a.fareLegs.map((l) => `${l.note || 'Fare'} ${l.amount}`).join(' + ')}</div>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400">No</span>
                  )}
                </td>
                <td className="py-2 px-4 text-right whitespace-nowrap">
                  <button onClick={() => openEdit(a)} className="text-brand-600 text-xs font-medium mr-3">Edit</button>
                  <button onClick={() => handleDelete(a._id)} className="text-slate-300 hover:text-red-500 inline-block align-middle">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visibleAttendance.length === 0 && (
          <div className="text-center py-8 text-sm text-slate-400">
            No attendance recorded for this job yet.
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Attendance' : 'Record Attendance'}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}

          {!editingId && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBulkMode(false)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                  !bulkMode ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setBulkMode(true)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                  bulkMode ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Multiple Dates
              </button>
            </div>
          )}

          {bulkMode ? (
            <div>
              <label className="label">Dates ({bulkDates.filter((d) => d).length} added)</label>
              <div className="space-y-2">
                {bulkDates.map((d, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      type="date"
                      className="input"
                      value={d}
                      onChange={(e) => updateBulkDate(i, e.target.value)}
                    />
                    {bulkDates.length > 1 && (
                      <button type="button" onClick={() => removeBulkDateField(i)} className="text-slate-400 hover:text-red-500 shrink-0">
                        <X size={18} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={addBulkDateField} className="text-brand-600 text-xs font-medium mt-2">
                + Add Another Date
              </button>
              <p className="text-xs text-slate-400 mt-2">
                All dates share the same shift, rate, fare and notes below.
              </p>
            </div>
          ) : (
            <div>
              <label className="label">Date</label>
              <input required type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
          )}

          {!bulkMode && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Start Time</label>
                <input type="time" className="input" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
              </div>
              <div>
                <label className="label">End Time</label>
                <input type="time" className="input" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Day/Night</label>
              <select className="input" value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}>
                <option>Day</option>
                <option>Night</option>
              </select>
            </div>
            <div>
              <label className="label">Rate (KES)</label>
              <input type="number" className="input" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} />
            </div>
          </div>

                    {!editingId && hasExtraSites && (
            <div className="border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="text-sm font-medium text-ink-800">Sites visited</div>
              {jobSiteIds.map((id) => (
                <label key={id} className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={visitedSites.includes(id)}
                    onChange={(e) =>
                      setVisitedSites(e.target.checked ? [...visitedSites, id] : visitedSites.filter((x) => x !== id))
                    }
                  />
                  {siteNames(id)}
                </label>
              ))}
              {visitedSites.length > 1 && (
                <div>
                  <label className="label">Count these visits as</label>
                  <select className="input" value={siteMode} onChange={(e) => setSiteMode(e.target.value)}>
                    <option value="oneDay">One day (one rate for all the sites)</option>
                    <option value="perSite">One day for each site</option>
                  </select>
                </div>
              )}
              <p className="text-xs text-slate-400">
                This will record {siteMode === 'perSite' && visitedSites.length > 1 ? `${visitedSites.length} days (one for each site)` : '1 day'}
                {bulkMode ? ' for each date' : ''}.
              </p>
            </div>
          )}

          <div className="border border-slate-200 rounded-lg p-3 space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-ink-800">
              <input
                type="checkbox"
                checked={fareNeeded}
                onChange={(e) => {
                  setFareNeeded(e.target.checked);
                  if (e.target.checked) {
                    if (!(form.fareLegs || []).length) setForm({ ...form, fareLegs: [{ amount: form.fare || '', note: '' }] });
                  } else setForm({ ...form, fare: 0, fareLegs: [] });
                }}
              />
              Was fare needed for {bulkMode ? 'these visits' : 'this job'}?
            </label>
            {fareNeeded && (
              <div data-fare-legs="1" className="space-y-2">
                <label className="label">Fare{bulkMode ? ' per visit' : ''} (KES) - add each part of the trip</label>
                {(form.fareLegs || []).map((leg, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      className="input w-28"
                      placeholder="Amount"
                      value={leg.amount}
                      onChange={(e) => setFareLeg(i, { amount: e.target.value })}
                    />
                    <input
                      type="text"
                      className="input flex-1"
                      placeholder="Where to? (optional)"
                      value={leg.note || ''}
                      onChange={(e) => setFareLeg(i, { note: e.target.value })}
                    />
                    {(form.fareLegs || []).length > 1 && (
                      <button type="button" onClick={() => removeFareLeg(i)} className="text-slate-400 hover:text-red-500 px-1" aria-label="Remove fare">x</button>
                    )}
                  </div>
                ))}
                {fareTrips.length > 0 && (
                  <div data-fare-presets="1" className="flex flex-wrap gap-2">
                    {fareTrips.map((t, i) => (
                      <button key={i} type="button" onClick={() => addTrip(t)} className="px-2.5 py-1 rounded-full text-xs border border-slate-200 text-slate-600">
                        {t.label} {t.amount}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" onClick={addFareLeg} className="text-brand-600 text-xs font-medium">+ Add another fare</button>
                <div className="text-sm text-ink-800">Total: {formatKES(sumLegs(form.fareLegs))}</div>
              </div>
            )}
          </div>

          <div>
            <label className="label">Notes</label>
            <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <button disabled={saving} className="btn-primary w-full">
            {saving
              ? 'Saving...'
              : bulkMode
              ? `Save ${bulkDates.filter((d) => d).length} Attendance Record${bulkDates.filter((d) => d).length !== 1 ? 's' : ''}`
              : editingId
              ? 'Save Changes'
              : 'Save Attendance'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

function sumLegs(legs) {
  return (legs || []).reduce((s, l) => s + (Number(l && l.amount) || 0), 0);
}

function cleanLegs(legs) {
  return (legs || [])
    .map((l) => ({ amount: Number(l && l.amount) || 0, note: String((l && l.note) || '').trim() }))
    .filter((l) => l.amount > 0);
}

function faresSpent(job) {
  return (job.attendance || []).reduce((s, a) => s + (Number(a.fare) || 0), 0);
}

function emptyAttendanceForm(rate) {
  return { date: '', startTime: '', endTime: '', shift: 'Day', rate, fare: 0, fareLegs: [], notes: '' };
}

function PaymentsTab({ job, onChange }) {
  const toast = useToast();
  const [availablePayments, setAvailablePayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState('');
  const [allocateAmount, setAllocateAmount] = useState(0);
  const [allocateType, setAllocateType] = useState('Payment');
  const [allocating, setAllocating] = useState(false);
  const [allocateError, setAllocateError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState(0);
  const [editType, setEditType] = useState('Payment');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const [pendingRemoveIds, setPendingRemoveIds] = useState(new Set());
  const timersRef = useRef({});

  useEffect(() => () => {
    Object.values(timersRef.current).forEach((t) => clearTimeout(t));
  }, []);

  const loadAvailablePayments = () => {
    setLoadingPayments(true);
    api
      .get('/payments')
      .then((res) => setAvailablePayments(res.data.filter((p) => p.unallocated > 0)))
      .finally(() => setLoadingPayments(false));
  };

  useEffect(loadAvailablePayments, []);

  useEffect(() => {
    const payment = availablePayments.find((p) => p._id === selectedPayment);
    if (payment) {
      setAllocateAmount(Math.min(payment.unallocated, job.outstanding || payment.unallocated));
    }
  }, [selectedPayment]);

  const handleAllocate = async () => {
    setAllocating(true);
    setAllocateError('');
    try {
      await api.post(`/payments/${selectedPayment}/allocate`, {
        jobId: job._id,
        amount: allocateAmount,
        allocationType: allocateType,
      });
      toast.success('Payment allocated');
      setSelectedPayment('');
      setAllocateAmount(0);
      setAllocateType('Payment');
      loadAvailablePayments();
      onChange();
    } catch (err) {
      setAllocateError(err.response?.data?.message || 'Failed to allocate payment');
    } finally {
      setAllocating(false);
    }
  };

  const startEdit = (allocation) => {
    setEditingId(allocation._id);
    setEditAmount(allocation.amount);
    setEditType(allocation.allocationType || 'Payment');
    setEditError('');
  };

  const saveEdit = async (allocationId) => {
    setEditSaving(true);
    setEditError('');
    try {
      await api.put(`/payments/allocations/${allocationId}`, { amount: editAmount, allocationType: editType });
      toast.success('Allocation updated');
      setEditingId(null);
      loadAvailablePayments();
      onChange();
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update allocation');
    } finally {
      setEditSaving(false);
    }
  };

  const removeAllocation = async (allocationId) => {
    if (!confirm('Remove this payment allocation? The money goes back to the payment so you can allocate it again.')) return;
    setPendingRemoveIds((prev) => new Set(prev).add(allocationId)); // hide it right away
    try {
      await api.delete(`/payments/allocations/${allocationId}`);
      toast.success('Payment allocation removed');
      loadAvailablePayments();
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove allocation');
      setPendingRemoveIds((prev) => {
        const next = new Set(prev);
        next.delete(allocationId);
        return next;
      });
    }
  };

  const visibleAllocations = (job.allocations || []).filter((a) => !pendingRemoveIds.has(a._id));

  return (
    <div className="space-y-4">
      <QuickMpesaAdd job={job} onDone={() => { loadAvailablePayments(); onChange(); }} />
      <QuickCashAdd job={job} onDone={() => { loadAvailablePayments(); onChange(); }} />

      <div className="card space-y-3">
        <div className="font-semibold text-ink-900 text-sm">Allocate an M-PESA Payment to This Job</div>
        {allocateError && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{allocateError}</div>}
        {loadingPayments ? (
          <RowsSkeleton rows={3} />
        ) : availablePayments.length === 0 ? (
          <div className="text-sm text-slate-400">
            No unallocated M-PESA payments available. Paste a new M-PESA message in the box above.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="label">Payment</label>
                <select className="input" value={selectedPayment} onChange={(e) => setSelectedPayment(e.target.value)}>
                  <option value="">Select a payment...</option>
                  {availablePayments.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.mpesaTransaction?.transactionCode || p.method} - {formatKES(p.unallocated)} unallocated ({formatDate(p.receivedDate)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Amount to Allocate</label>
                <input
                  type="number"
                  className="input"
                  value={allocateAmount}
                  onChange={(e) => setAllocateAmount(Number(e.target.value))}
                  disabled={!selectedPayment}
                />
              </div>
            </div>
            <div>
              <label className="label">This money is for</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAllocateType('Payment')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                    allocateType === 'Payment' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Job Payment
                </button>
                <button
                  type="button"
                  onClick={() => setAllocateType('Fare')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                    allocateType === 'Fare' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  Fare / Transport
                </button>
              </div>
            </div>
            <button
              onClick={handleAllocate}
              disabled={!selectedPayment || allocating}
              className="btn-primary w-full sm:w-auto flex items-center justify-center gap-1.5"
            >
              <Link2 size={15} /> {allocating ? 'Allocating...' : 'Allocate to This Job'}
            </button>
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <div className="font-semibold text-ink-900 text-sm">Payments Allocated to This Job</div>
        {editError && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{editError}</div>}
        <div className="divide-y divide-slate-50">
          {visibleAllocations.length === 0 && (
            <div className="text-sm text-slate-400 py-4">No payments allocated to this job yet.</div>
          )}
          {visibleAllocations.map((a) => (
            <div key={a._id} className="py-2.5">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2">
                    {editingId === a._id ? (
                      <input
                        type="number"
                        className="input w-32"
                        value={editAmount}
                        onChange={(e) => setEditAmount(Number(e.target.value))}
                      />
                    ) : (
                      <span className="font-medium text-ink-900">{formatKES(a.amount)}</span>
                    )}
                    <span
                      className={`badge ${
                        a.allocationType === 'Expense' ? 'bg-amber-50 text-amber-700' : (a.allocationType || 'Payment') === 'Fare' ? 'bg-blue-50 text-blue-700' : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {a.allocationType === 'Expense' ? 'Expense' : (a.allocationType || 'Payment') === 'Fare' ? 'Fare' : 'Job Payment'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {a.payment?.method} | {formatDate(a.payment?.receivedDate)}
                    {a.payment?.mpesaTransaction?.transactionCode ? ` | ${a.payment.mpesaTransaction.transactionCode}` : ''}
                  </div>
                  {editingId === a._id && a.allocationType !== 'Expense' && (
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => setEditType('Payment')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                          editType === 'Payment' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Job Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditType('Fare')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                          editType === 'Fare' ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Fare / Transport
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm shrink-0 ml-3">
                  {editingId === a._id ? (
                    <>
                      <button onClick={() => saveEdit(a._id)} disabled={editSaving} className="text-brand-600 text-xs font-medium">
                        {editSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button onClick={() => setEditingId(null)} className="text-slate-400 text-xs font-medium">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(a)} className="text-brand-600 text-xs font-medium">Edit</button>
                      <button onClick={() => removeAllocation(a._id)} className="text-red-500 text-xs font-medium">Remove</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DocumentsTab({ job, onChange }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState('Job Card');

  const handleUpload = async (e) => {
    const file = await compressImage(e.target.files[0]);
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('job', job._id);
      formData.append('category', category);
      await api.post('/documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document uploaded');
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (docId) => {
    if (!confirm('Delete this document?')) return;
    try {
      await api.delete(`/documents/${docId}`);
      toast.success('Document deleted');
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete document');
    }
  };

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-3">
        <select className="input max-w-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option>Job Card</option>
          <option>Payment Statement</option>
          <option>Site Photo</option>
          <option>Other</option>
        </select>
        <label className="btn-secondary flex items-center gap-1.5 cursor-pointer">
          <Upload size={15} /> {uploading ? 'Uploading...' : 'Upload File'}
          <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {(job.documents || []).map((d) => (
          <JobDocumentCard key={d._id} doc={d} onDelete={handleDelete} />
        ))}
        {(!job.documents || job.documents.length === 0) && (
          <div className="text-sm text-slate-400 col-span-full py-4">No documents uploaded for this job.</div>
        )}
      </div>
    </div>
  );
}

function JobDocumentCard({ doc, onDelete }) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const thumbUrl = getThumbnailUrl(doc.url);

  return (
    <div className="card p-0 overflow-hidden">
      <a href={doc.url} target="_blank" rel="noreferrer" className="block bg-slate-50 h-28 flex items-center justify-center overflow-hidden">
        {thumbUrl && !thumbFailed ? (
          <img
            src={thumbUrl}
            alt={doc.filename}
            className="w-full h-full object-cover"
            onError={() => setThumbFailed(true)}
          />
        ) : (
          <FileIcon size={28} className="text-slate-300" />
        )}
      </a>
      <div className="p-3">
        <a href={doc.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-ink-800 hover:text-brand-600">
          <FileText size={14} className="shrink-0" /> <span className="truncate">{doc.filename}</span>
        </a>
        <div className="text-xs text-slate-400 mt-1">{doc.category} | {formatDate(doc.createdAt)}</div>
        <button onClick={() => onDelete(doc._id)} className="text-xs text-red-500 mt-2">Delete</button>
      </div>
    </div>
  );
}

function NotesTab({ job, onChange }) {
  const toast = useToast();
  const [notes, setNotes] = useState(job.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/jobs/${job._id}`, { notes });
      toast.success('Notes saved');
      onChange();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save notes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card space-y-3">
      <textarea className="input" rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Notes'}</button>
    </div>
  );
}

function QuickMpesaAdd({ job, onDone }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [parsed, setParsed] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [type, setType] = useState('Payment');
  const [allocAmount, setAllocAmount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setMessage('');
    setParsed(null);
    setDuplicate(null);
    setType('Payment');
    setAllocAmount(0);
    setError('');
  };

  const suggestAmount = (amount, t) => {
    const total = Number(amount) || 0;
    if (t === 'Payment' && job.outstanding > 0) return Math.min(total, job.outstanding);
    return total;
  };

  const handleParse = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await parseMessage(message);
      if (result.queuedDuplicate) {
        setError('This message is already saved on this phone and waiting to sync.');
        return;
      }
      setParsed(result.parsed);
      setDuplicate(result.duplicate);
      setAllocAmount(suggestAmount(result.parsed.amount, type));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to read message');
    } finally {
      setBusy(false);
    }
  };

  const chooseType = (t) => {
    setType(t);
    if (parsed) setAllocAmount(suggestAmount(parsed.amount, t));
  };

  const handleSave = async () => {
    setBusy(true);
    setError('');
    try {
      const steps = [];
      let paymentId;
      if (duplicate) {
        // Already saved before: reuse its payment record instead of creating a duplicate
        const { data: payments } = await api.get('/payments');
        const existing = payments.find((p) => p.mpesaTransaction && p.mpesaTransaction._id === duplicate.id);
        if (!existing) throw new Error('This code exists but has no payment record. Check the M-PESA Payments page.');
        paymentId = existing._id;
      } else {
        // new ids are made on the phone, so all three steps can be saved together when there is no signal
        const txId = newObjectId();
        paymentId = newObjectId();
        steps.push({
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
        });
        steps.push({
          url: '/payments',
          body: {
            _id: paymentId,
            method: 'M-PESA',
            mpesaTransaction: txId,
            amount: parsed.amount,
            receivedDate: parsed.transactionDate || new Date().toISOString(),
          },
          label: `Payment for ${parsed.transactionCode}`,
        });
      }
      steps.push({
        url: `/payments/${paymentId}/allocate`,
        body: { jobId: job._id, amount: Number(allocAmount), allocationType: type },
        label: `Allocate KES ${Number(allocAmount)} to a job`,
      });
      const outcome = await postChain(steps);
      toast.success(outcome.queued ? 'No signal - saved on this phone, it will sync when you are online' : 'M-PESA payment added and allocated');
      reset();
      setOpen(false);
      onDone();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn-secondary w-full flex items-center justify-center gap-1.5">
        <Plus size={16} /> Paste New M-PESA Message
      </button>
    );
  }

  const toggleClass = (active) =>
    `flex-1 py-2 rounded-lg text-sm font-medium border ${
      active ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-200'
    }`;

  return (
    <div className="card space-y-3">
      <div className="flex justify-between items-center">
        <div className="font-semibold text-ink-900 text-sm">Paste New M-PESA Message</div>
        <button onClick={() => { reset(); setOpen(false); }} className="text-slate-400 hover:text-slate-600">
          <X size={18} />
        </button>
      </div>
      {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}

      {!parsed && (
        <div className="space-y-3">
          <textarea
            className="input font-mono text-xs"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Paste the M-PESA confirmation message here"
          />
          <button onClick={handleParse} disabled={busy || !message.trim()} className="btn-primary w-full">
            {busy ? 'Reading...' : 'Read Message'}
          </button>
        </div>
      )}

      {parsed && (
        <div className="space-y-3">
          {duplicate && (
            <div className="text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              This code is already saved. It will not be added twice - the existing payment will be allocated to this job.
            </div>
          )}
          {!parsed.parsedSuccessfully && !duplicate && (
            <div className="text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              Some fields could not be read. Please check them below.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Code</label>
              <input className="input" disabled={!!duplicate} value={parsed.transactionCode || ''} onChange={(e) => setParsed({ ...parsed, transactionCode: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <label className="label">Amount</label>
              <input
                type="number"
                className="input"
                disabled={!!duplicate}
                value={parsed.amount || ''}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setParsed({ ...parsed, amount: v });
                  setAllocAmount(suggestAmount(v, type));
                }}
              />
            </div>
            <div>
              <label className="label">Sender</label>
              <input className="input" disabled={!!duplicate} value={parsed.sender || ''} onChange={(e) => setParsed({ ...parsed, sender: e.target.value })} />
            </div>
            <div>
              <label className="label">Date / Time</label>
              <input
                type="datetime-local"
                className="input"
                disabled={!!duplicate}
                value={toNairobiInput(parsed.transactionDate)}
                onChange={(e) => setParsed({ ...parsed, transactionDate: fromNairobiInput(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <label className="label">This money is for</label>
            <div className="flex gap-2">
              <button type="button" onClick={() => chooseType('Payment')} className={toggleClass(type === 'Payment')}>Job Payment</button>
              <button type="button" onClick={() => chooseType('Fare')} className={toggleClass(type === 'Fare')}>Fare / Transport</button>
            </div>
          </div>
          <div>
            <label className="label">Amount to Allocate to This Job</label>
            <input type="number" className="input" value={allocAmount} onChange={(e) => setAllocAmount(Number(e.target.value))} />
          </div>
          <div className="flex gap-2">
            <button onClick={reset} className="btn-secondary flex-1">Back</button>
            <button
              onClick={handleSave}
              disabled={busy || !parsed.amount || !(Number(allocAmount) > 0)}
              className="btn-primary flex-1"
            >
              {busy ? 'Saving...' : 'Save and Allocate'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}