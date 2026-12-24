import { useState } from 'react';
import api from '../api/axios';

const KEYS = [
  ['clients', 'Clients'], ['sites', 'Sites'], ['jobs', 'Jobs'], ['attendance', 'Visits'], ['payments', 'Payments'],
  ['allocations', 'Payment allocations'], ['mpesa', 'M-PESA messages'], ['documents', 'Documents'], ['transport', 'Transport'],
  ['historical', 'Historical records'], ['expenses', 'Expenses'], ['income', 'Other income'],
  ['casuals', 'Casuals'], ['casualWork', 'Casual work'], ['casualPay', 'Casual payments'],
];

// Restore check: pick a backup file and see that it can be read and how it compares with your data now.
export default function BackupCheck() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const check = async (file) => {
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      let parsed;
      try {
        parsed = JSON.parse(await file.text());
      } catch (e) {
        setResult({ ok: false, message: 'This file is not a readable backup (it is not valid JSON).' });
        return;
      }
      const data = parsed && parsed.data;
      if (!data || typeof data !== 'object' || !Array.isArray(data.jobs) || !Array.isArray(data.clients)) {
        setResult({ ok: false, message: 'This does not look like a Work Tracker backup (jobs or clients are missing).' });
        return;
      }
      const live = (await api.get('/backup/export')).data.data;
      const rows = KEYS.map(([k, label]) => {
        const inFile = Array.isArray(data[k]) ? data[k].length : null;
        const now = Array.isArray(live[k]) ? live[k].length : 0;
        return { k, label, inFile, now };
      });
      const missing = rows.filter((r) => r.inFile !== null && r.inFile > r.now);
      const newer = rows.filter((r) => r.inFile !== null && r.now > r.inFile);
      let message = 'This backup can be read and matches your data right now.';
      let ok = true;
      if (missing.length) {
        ok = false;
        message = 'Warning: this backup has more records than your account has now (' + missing.map((r) => r.label).join(', ') + '). Something may have been deleted since.';
      } else if (newer.length) {
        message = 'This backup can be read. Your account has newer records than the file (' + newer.map((r) => r.label).join(', ') + ') - make a fresh backup.';
      }
      setResult({ ok, message, rows, exportedAt: parsed.exportedAt });
    } catch (e) {
      setResult({ ok: false, message: 'Could not check the file - check your signal and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2" data-backup-check="1">
      <label className="btn-secondary w-full flex items-center justify-center gap-1.5 cursor-pointer text-sm">
        {busy ? 'Checking...' : 'Check a backup file'}
        <input type="file" accept="application/json,.json" className="hidden" disabled={busy} onChange={(e) => check(e.target.files && e.target.files[0])} />
      </label>
      {result && (
        <div className={`rounded-lg px-3 py-2 text-xs ${result.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`} data-backup-result="1">
          <div className="font-medium">{result.message}</div>
          {result.exportedAt && <div className="mt-1">Made on {new Date(result.exportedAt).toLocaleString('en-GB')}</div>}
          {result.rows && (
            <div className="mt-2 grid grid-cols-3 gap-x-2 text-[11px]">
              <b>Item</b><b>In file</b><b>Now</b>
              {result.rows.map((r) => (
                <div key={r.k} className="contents">
                  <span>{r.label}</span><span>{r.inFile === null ? 'not in file' : r.inFile}</span><span>{r.now}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}