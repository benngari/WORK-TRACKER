import { useEffect, useState } from 'react';
import { Plus, Briefcase, Copy } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import { TableSkeleton } from '../components/Skeletons.jsx';
import Modal from '../components/Modal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { SortTh, useSort } from '../components/SortHeader.jsx';
import { formatKES, formatDate, siteLabel } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';
import WorkedTodayButton from '../components/WorkedToday.jsx';
import { postChain, newObjectId } from '../utils/offlineQueue.js';

const emptyForm = {
  client: '', site: '', jobCardRef: '', jobType: '', description: '',
  status: 'Completed', rate: 1500, paymentDueDate: '', notes: '',
  date: new Date().toISOString().slice(0, 10), fare: 0,
};

const emptyQuickClient = { name: '', type: 'Direct Client', contactPerson: '', phone: '', defaultRate: 1500 };
const emptyQuickSite = {
  siteType: 'Bank', bankName: '', branch: '', branchCode: '',
  siteName: '', town: '', county: '', isNairobi: false,
};

function loadStoredFilters() {
  try {
    const raw = localStorage.getItem('wt_job_filters');
    return raw ? JSON.parse(raw) : { client: '', status: '' };
  } catch {
    return { client: '', status: '' };
  }
}

export default function Jobs() {
  const navigate = useNavigate();
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [clients, setClients] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  // the phone's + button opens this page with ?new=1 so a new job starts straight away
  useEffect(() => {
    if (searchParams.get('new')) {
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(loadStoredFilters);
  const [repeatJob, setRepeatJob] = useState(null);
  const [visible, setVisible] = useState(50);

  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClientForm, setQuickClientForm] = useState(emptyQuickClient);
  const [quickClientSaving, setQuickClientSaving] = useState(false);

  const [quickSiteOpen, setQuickSiteOpen] = useState(false);
  const [quickSiteForm, setQuickSiteForm] = useState(emptyQuickSite);
  const [quickSiteSaving, setQuickSiteSaving] = useState(false);

  const { sorted, sort, toggle } = useSort(jobs, 'date', 'desc', {
    date: (j) => { const d = j.lastVisit || j.date; return d ? new Date(d).getTime() : null; },
    client: (j) => j.client?.name,
    site: (j) => siteLabel(j.site),
  });

  const load = () => {
    setLoading(true);
    const params = {};
    if (filters.client) params.client = filters.client;
    if (filters.status) params.status = filters.status;
    Promise.all([api.get('/jobs', { params }), api.get('/clients'), api.get('/sites')])
      .then(([j, c, s]) => {
        setJobs(j.data);
        setClients(c.data);
        setSites(s.data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, [filters]);

  const updateFilters = (next) => {
    setFilters(next);
    localStorage.setItem('wt_job_filters', JSON.stringify(next));
  };

  const clientSites = sites.filter((s) => s.client?._id === form.client);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { client, site, jobCardRef, jobType, description, status, rate, paymentDueDate, notes } = form;
      const jobId = newObjectId();
      const steps = [
        {
          url: '/jobs',
          body: {
            _id: jobId,
            client, site, jobCardRef, jobType, description, status, rate, paymentDueDate, notes,
            extraSites: form.extraSites || [],
            multiSiteMode: form.multiSiteMode || 'oneDay',
            expectedPaymentOverride: form.wholeJob && form.jobTotal !== '' && form.jobTotal != null ? Number(form.jobTotal) : null,
          },
          label: 'New job',
        },
      ];

      // several sites on the first visit: one day for all of them, or one day for each site
      const extraSiteIds = form.extraSites || [];
      const visitedSiteIds = [site, ...extraSiteIds];
      if (extraSiteIds.length && (form.multiSiteMode || 'oneDay') === 'perSite') {
        for (let i = 0; i < visitedSiteIds.length; i += 1) {
          steps.push({
            url: '/attendance',
            body: { job: jobId, date: form.date, rate: form.rate, fare: i === 0 ? form.fare : 0, sites: [visitedSiteIds[i]] },
            label: 'First visit',
          });
        }
      } else {
        steps.push({
          url: '/attendance',
          body: { job: jobId, date: form.date, rate: form.rate, fare: form.fare, sites: extraSiteIds.length ? visitedSiteIds : undefined },
          label: 'First visit',
        });
      }

      // with no signal the job and its first visit are saved on the phone, in order, and sent later
      const outcome = await postChain(steps);
      toast.success(outcome.queued ? 'No signal - the job is saved on this phone and will sync when you are online' : 'Job created');
      setModalOpen(false);
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create job');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickClientSubmit = async (e) => {
    e.preventDefault();
    setQuickClientSaving(true);
    try {
      const { data: newClient } = await api.post('/clients', quickClientForm);
      toast.success('Client added');
      setClients((prev) => [...prev, newClient].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((prev) => ({ ...prev, client: newClient._id, site: '', rate: newClient.defaultRate || prev.rate }));
      setQuickClientOpen(false);
      setQuickClientForm(emptyQuickClient);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add client');
    } finally {
      setQuickClientSaving(false);
    }
  };

  const handleQuickSiteSubmit = async (e) => {
    e.preventDefault();
    setQuickSiteSaving(true);
    try {
      const { data: newSite } = await api.post('/sites', { ...quickSiteForm, client: form.client });
      toast.success('Site added');
      setSites((prev) => [...prev, newSite]);
      setForm((prev) => ({ ...prev, site: newSite._id }));
      setQuickSiteOpen(false);
      setQuickSiteForm(emptyQuickSite);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add site');
    } finally {
      setQuickSiteSaving(false);
    }
  };

  const th = 'py-3 px-4';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <select className="input max-w-xs" value={filters.client} onChange={(e) => updateFilters({ ...filters, client: e.target.value })}>
            <option value="">All Clients</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className="input max-w-xs" value={filters.status} onChange={(e) => updateFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            <option>Open</option>
            <option>In Progress</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>
        </div>
        <button className="btn-primary flex items-center gap-1.5" onClick={() => setModalOpen(true)}>
          <Plus size={16} /> New Job
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : jobs.length === 0 ? (
        <div className="card text-center py-10 text-slate-400">
          <Briefcase className="mx-auto mb-2" />
          No jobs yet.
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                <SortTh label="Date" k="date" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} className={th} />
                <SortTh label="Site" k="site" sort={sort} onSort={toggle} className={th} />
                <th className={th}>Job Card</th>
                <SortTh label="Callouts" k="attendanceCount" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Expected" k="expected" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Paid" k="paid" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Balance" k="outstanding" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Status" k="paymentStatus" sort={sort} onSort={toggle} className={th} />
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, visible).map((j) => (
                <tr
                  key={j._id}
                  className="border-b border-slate-50 last:border-0 hover:bg-slate-50 cursor-pointer"
                  onClick={() => navigate(`/jobs/${j._id}`)}
                  onMouseEnter={() => api.get(`/jobs/${j._id}`).catch(() => {})}
                  onTouchStart={() => api.get(`/jobs/${j._id}`).catch(() => {})}
                >
                  <td className="py-2.5 px-4 text-slate-600" data-job-date="1">
                    {formatDate(j.lastVisit || j.date)}
                    {j.firstVisit && j.lastVisit && formatDate(j.firstVisit) !== formatDate(j.lastVisit) && (
                      <div className="text-[11px] text-slate-400" data-job-since="1">since {formatDate(j.firstVisit)}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-ink-900">{j.client?.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{siteLabel(j.site)}{(j.extraSites || []).length > 0 ? ` +${j.extraSites.length}` : ''}</td>
                  <td className="py-2.5 px-4 text-slate-600">{j.jobCardRef || '-'}</td>
                  <td className="py-2.5 px-4 text-slate-600">{j.attendanceCount}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatKES(j.expected)}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatKES(j.paid)}</td>
                  <td className="py-2.5 px-4 font-medium text-amber-600">{formatKES(j.outstanding)}</td>
                  <td className="py-2.5 px-4"><StatusBadge status={j.paymentStatus} /></td>
                  <td className="py-2.5 px-4 text-right">
                    <WorkedTodayButton job={j} onDone={load} iconOnly />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRepeatJob(j);
                      }}
                      className="text-slate-400 hover:text-brand-600"
                      title="Repeat this job (same client/site/rate, new date)"
                    >
                      <Copy size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        {sorted.length > visible && (
          <div className="p-3 text-center border-t border-slate-100">
            <button className="btn-secondary" onClick={() => setVisible(visible + 50)}>
              Show more ({sorted.length - visible} left)
            </button>
          </div>
        )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Job" wide>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <div className="text-sm bg-red-50 text-red-600 rounded-lg px-3 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="label mb-0">Client</label>
                <button type="button" onClick={() => setQuickClientOpen(true)} className="text-xs text-brand-600 font-medium">
                  + New Client
                </button>
              </div>
              <select required className="input" value={form.client} onChange={(e) => {
                const client = clients.find((c) => c._id === e.target.value);
                setForm({ ...form, client: e.target.value, site: '', extraSites: [], rate: client?.defaultRate || 1500 });
              }}>
                <option value="">Select client...</option>
                {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="label mb-0">Site</label>
                <button
                  type="button"
                  onClick={() => setQuickSiteOpen(true)}
                  disabled={!form.client}
                  className="text-xs text-brand-600 font-medium disabled:text-slate-300"
                >
                  + New Site
                </button>
              </div>
              <select required className="input" value={form.site} onChange={(e) => {
                const site = clientSites.find((s) => s._id === e.target.value);
                // a site's own default rate wins; otherwise keep the client's rate already filled in
                setForm({ ...form, site: e.target.value, rate: site && site.defaultRate != null ? site.defaultRate : form.rate });
              }} disabled={!form.client}>
                <option value="">Select site...</option>
                {clientSites.map((s) => <option key={s._id} value={s._id}>{siteLabel(s)}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Date of Visit</label>
              <input required type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Rate</label>
              <input type="number" className="input" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} />
            </div>
            <div>
              <label className="label">Fare</label>
              <input type="number" className="input" value={form.fare} onChange={(e) => setForm({ ...form, fare: Number(e.target.value) })} />
            </div>
          </div>

                    <div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={!!form.wholeJob}
                onChange={(e) => setForm({ ...form, wholeJob: e.target.checked })}
              />
              Paid as one total for the whole job (not per day)
            </label>
            {form.wholeJob && (
              <div className="mt-2">
                <label className="label">Agreed total for the whole job (KES)</label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.jobTotal ?? ''}
                  onChange={(e) => setForm({ ...form, jobTotal: e.target.value })}
                  placeholder="e.g. 5000"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Use this when you work several days and are paid one sum that does not divide by your day rate.
                </p>
              </div>
            )}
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

                    {form.site && (() => {
            const chosen = clientSites.find((s) => s._id === form.site);
            if (!chosen) return null;
            const hasCoords = chosen.latitude != null && chosen.longitude != null;
            const place = [chosen.location, chosen.town, chosen.county].filter(Boolean).join(', ');
            return (
              <div className="text-xs rounded-lg bg-slate-100 text-slate-600 px-3 py-2">
                Location: {place || 'not added yet'} | {hasCoords ? `coordinates saved (${Number(chosen.latitude).toFixed(5)}, ${Number(chosen.longitude).toFixed(5)})` : 'No coordinates saved yet - add them from the job page after saving.'}
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Job Card / Reference</label>
              <input className="input" value={form.jobCardRef} onChange={(e) => setForm({ ...form, jobCardRef: e.target.value })} />
            </div>
            <div>
              <label className="label">Job Type</label>
              <input className="input" value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} placeholder="e.g. Repair, Installation" />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              <label className="label">Payment Due Date</label>
              <input type="date" className="input" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <button disabled={saving} className="btn-primary w-full">{saving ? 'Saving...' : 'Create Job'}</button>
        </form>
      </Modal>

      <Modal open={quickClientOpen} onClose={() => setQuickClientOpen(false)} title="Quick Add Client">
        <form onSubmit={handleQuickClientSubmit} className="space-y-3">
          <div>
            <label className="label">Name</label>
            <input required className="input" value={quickClientForm.name} onChange={(e) => setQuickClientForm({ ...quickClientForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Type</label>
            <select className="input" value={quickClientForm.type} onChange={(e) => setQuickClientForm({ ...quickClientForm, type: e.target.value })}>
              <option>Contractor</option>
              <option>Direct Client</option>
              <option>Agency</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className="label">Default Rate</label>
            <input type="number" className="input" value={quickClientForm.defaultRate} onChange={(e) => setQuickClientForm({ ...quickClientForm, defaultRate: Number(e.target.value) })} />
          </div>
          <button disabled={quickClientSaving} className="btn-primary w-full">{quickClientSaving ? 'Saving...' : 'Add Client & Continue'}</button>
        </form>
      </Modal>

      <Modal open={quickSiteOpen} onClose={() => setQuickSiteOpen(false)} title="Quick Add Site">
        <form onSubmit={handleQuickSiteSubmit} className="space-y-3">
          <div>
            <label className="label">Site Type</label>
            <select className="input" value={quickSiteForm.siteType} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, siteType: e.target.value })}>
              <option>Bank</option>
              <option>Office</option>
              <option>Shop</option>
              <option>Warehouse</option>
              <option>Institution</option>
              <option>Customer Premises</option>
              <option>Other</option>
            </select>
          </div>
          {quickSiteForm.siteType === 'Bank' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Bank Name</label>
                <input required className="input" value={quickSiteForm.bankName} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, bankName: e.target.value })} />
              </div>
              <div>
                <label className="label">Branch</label>
                <input required className="input" value={quickSiteForm.branch} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, branch: e.target.value })} />
              </div>
            </div>
          ) : (
            <div>
              <label className="label">Site Name</label>
              <input required className="input" value={quickSiteForm.siteName} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, siteName: e.target.value })} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Town</label>
              <input className="input" value={quickSiteForm.town} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, town: e.target.value })} />
            </div>
            <div>
              <label className="label">County</label>
              <input className="input" value={quickSiteForm.county} onChange={(e) => setQuickSiteForm({ ...quickSiteForm, county: e.target.value })} />
            </div>
          </div>
          <button disabled={quickSiteSaving} className="btn-primary w-full">{quickSiteSaving ? 'Saving...' : 'Add Site & Continue'}</button>
        </form>
      </Modal>

      {repeatJob && (
        <RepeatJobModal job={repeatJob} onClose={() => setRepeatJob(null)} onDone={load} />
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
      const newJobId = newObjectId();
      const outcome = await postChain([
        {
          url: '/jobs',
          body: {
            _id: newJobId,
            client: job.client?._id,
            site: job.site?._id,
            jobCardRef: job.jobCardRef,
            jobType: job.jobType,
            description: job.description,
            status: 'Completed', // repeated job
            rate: job.rate,
            paymentDueDate: '',
          },
          label: 'Repeated job',
        },
        { url: '/attendance', body: { job: newJobId, date, rate: job.rate, fare }, label: 'First visit' },
      ]);
      toast.success(outcome.queued ? 'No signal - saved on this phone, it will sync when you are online' : 'Job repeated');
      onClose();
      onDone();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to repeat job');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={true} onClose={onClose} title="Repeat This Job">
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
          <label className="label">Fare</label>
          <input type="number" className="input" value={fare} onChange={(e) => setFare(Number(e.target.value))} />
        </div>
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Creating...' : 'Create Repeat Job'}</button>
      </form>
    </Modal>
  );
}