import { useEffect, useState } from 'react';
import BackupCheck from '../components/BackupCheck.jsx';
import BackupRestore from '../components/BackupRestore.jsx';
import ExcelExport from '../components/ExcelExport.jsx';
import MonthlySummarySettings from '../components/MonthlySummarySettings.jsx';
import { Download } from 'lucide-react';
import api from '../api/axios';
import { FormSkeleton } from '../components/Skeletons.jsx';
import { setCurrency } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';

const currencyOptions = [
  { code: 'KES', label: 'KES — Kenyan Shilling' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'NGN', label: 'NGN — Nigerian Naira' },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
  { code: 'UGX', label: 'UGX — Ugandan Shilling' },
  { code: 'TZS', label: 'TZS — Tanzanian Shilling' },
  { code: 'GHS', label: 'GHS — Ghanaian Cedi' },
  { code: 'INR', label: 'INR — Indian Rupee' },
];

export default function SettingsPage() {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api.get('/settings').then((res) => {
      setSettings(res.data);
      setCurrency(res.data.currency);
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const { data } = await api.put('/settings', {
        defaultRate: settings.defaultRate,
        currency: settings.currency,
        monthlyTarget: Number(settings.monthlyTarget) || 0,
        monthlySummaryEmail: !!settings.monthlySummaryEmail,
        businessName: String(settings.businessName || '').trim(),
        businessPhone: String(settings.businessPhone || '').trim(),
        businessEmail: String(settings.businessEmail || '').trim(),
        paymentInfo: String(settings.paymentInfo || '').trim(),
        overdueDays: Number(settings.overdueDays) || 30,
        fareTrips: (settings.fareTrips || []).filter((t) => t.label && Number(t.amount) > 0).map((t) => ({ label: String(t.label).trim(), amount: Number(t.amount) })),
      });
      setSettings(data);
      setCurrency(data.currency);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const { data } = await api.get('/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `work-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      try { localStorage.setItem('wt_last_backup', String(Date.now())); } catch (e) { /* ignore */ }
      toast.success('Backup downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  if (!settings) return <FormSkeleton />;

  return (
    <div className="max-w-md space-y-4">
      <form onSubmit={handleSave} className="card space-y-4">
        <div>
          <label className="label">Default Rate (per callout/job)</label>
          <input
            type="number"
            className="input"
            value={settings.defaultRate}
            onChange={(e) => setSettings({ ...settings, defaultRate: Number(e.target.value) })}
          />
          <p className="text-xs text-slate-400 mt-1">
            Used as the default when creating a new job. Individual clients or jobs can still use a different rate.
          </p>
        </div>
        <div>
          <label className="label">Currency</label>
          <select
            className="input"
            value={settings.currency}
            onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
          >
            {currencyOptions.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">
            Applies everywhere amounts are shown across the app, right after you save.
          </p>
        </div>
        <div data-my-numbers="1" className="space-y-3 border-t border-slate-100 pt-4">
          <div>
            <label className="label">Monthly goal (KES)</label>
            <input type="number" min="0" className="input" value={settings.monthlyTarget || ''} onChange={(e) => setSettings({ ...settings, monthlyTarget: Number(e.target.value) })} placeholder="0 = no goal" />
            <p className="text-xs text-slate-400 mt-1">Counts job payments plus other income received in the month.</p>
          </div>
          <div>
            <label className="label">Call a job overdue when unpaid for (days)</label>
            <input type="number" min="1" className="input" value={settings.overdueDays || 30} onChange={(e) => setSettings({ ...settings, overdueDays: Number(e.target.value) })} />
            <p className="text-xs text-slate-400 mt-1">Counted from the last visit, even when no due date was set.</p>
          </div>
          <div>
            <label className="label">Usual fare trips</label>
            {(settings.fareTrips || []).map((t, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <input className="input flex-1" placeholder="Town to Thika" value={t.label || ''} onChange={(e) => setSettings((s) => ({ ...s, fareTrips: s.fareTrips.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} />
                <input type="number" min="0" className="input w-24" placeholder="KES" value={t.amount || ''} onChange={(e) => setSettings((s) => ({ ...s, fareTrips: s.fareTrips.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) } : x)) }))} />
                <button type="button" className="text-slate-400 hover:text-red-500 px-1" aria-label="Remove trip" onClick={() => setSettings((s) => ({ ...s, fareTrips: s.fareTrips.filter((_, j) => j !== i) }))}>x</button>
              </div>
            ))}
            <button type="button" className="text-brand-600 text-xs font-medium" onClick={() => setSettings((s) => ({ ...s, fareTrips: [...(s.fareTrips || []), { label: '', amount: 0 }] }))}>+ Add a usual trip</button>
            <p className="text-xs text-slate-400 mt-1">They show as one-tap buttons when you add a fare to a visit.</p>
          </div>
        </div>
        <div data-business-details="1" className="space-y-3 border-t border-slate-100 pt-4">
          <div className="text-sm font-semibold text-ink-900">Your details (on quotes and invoices)</div>
          <div>
            <label className="label">Business or your name</label>
            <input className="input" value={settings.businessName || ''} onChange={(e) => setSettings({ ...settings, businessName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Phone</label>
              <input className="input" value={settings.businessPhone || ''} onChange={(e) => setSettings({ ...settings, businessPhone: e.target.value })} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" value={settings.businessEmail || ''} onChange={(e) => setSettings({ ...settings, businessEmail: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">How clients should pay</label>
            <textarea className="input" rows={2} value={settings.paymentInfo || ''} onChange={(e) => setSettings({ ...settings, paymentInfo: e.target.value })} placeholder="e.g. M-PESA Till 123456 (your name)" />
          </div>
        </div>
        <MonthlySummarySettings settings={settings} setSettings={setSettings} />
        {saved && <div className="text-sm bg-brand-50 text-brand-700 rounded-lg px-3 py-2">Settings saved.</div>}
        <button disabled={saving} className="btn-primary w-full">{saving ? 'Saving...' : 'Save Settings'}</button>
      </form>

      <div className="card space-y-3">
        <div>
          <div className="font-semibold text-ink-900 text-sm">Data Backup</div>
          <p className="text-xs text-slate-500 mt-1">
            Downloads every client, site, job, attendance record, payment, and M-PESA transaction in your
            account as one JSON file — a safety copy independent of the database.
          </p>
        </div>
        <button onClick={handleExport} disabled={exporting} className="btn-secondary w-full flex items-center justify-center gap-1.5">
          <Download size={15} /> {exporting ? 'Preparing...' : 'Download Full Backup (JSON)'}
        </button>
        <ExcelExport />
        <BackupCheck />
        <BackupRestore />
      </div>
    </div>
  );
}