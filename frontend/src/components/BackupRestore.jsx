import { useState } from 'react';
import api, { clearApiCache } from '../api/axios';
import { downloadBackup } from '../utils/backup.js';

const KEYS = [
  ['clients', 'Clients'], ['sites', 'Sites'], ['jobs', 'Jobs'], ['attendance', 'Visits'], ['payments', 'Payments'],
  ['allocations', 'Payment allocations'], ['mpesa', 'M-PESA messages'], ['documents', 'Documents'], ['transport', 'Transport'],
  ['historical', 'Historical records'], ['expenses', 'Expenses'], ['income', 'Other income'],
  ['casuals', 'Casuals'], ['casualWork', 'Casual work'], ['casualPay', 'Casual payments'],
];

// Restore from a backup file: add what is missing (safe) or replace everything (after a safety backup and a typed confirmation).
export default function BackupRestore() {
  const [file, setFile] = useState(null); // { name, exportedAt, data, counts }
  const [error, setError] = useState('');
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const pick = async (f) => {
    setError('');
    setDone(null);
    setReplaceOpen(false);
    setTyped('');
    setFile(null);
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      const data = parsed && parsed.data;
      if (!data || !Array.isArray(data.jobs) || !Array.isArray(data.clients)) {
        setError('This does not look like a Work Tracker backup (jobs or clients are missing).');
        return;
      }
      const counts = KEYS.map(([k, label]) => ({ k, label, n: Array.isArray(data[k]) ? data[k].length : 0 })).filter((r) => r.n > 0);
      setFile({ name: f.name, exportedAt: parsed.exportedAt, data, counts });
    } catch (e) {
      setError('This file is not a readable backup (it is not valid JSON).');
    }
  };

  const run = async (mode) => {
    setBusy(true);
    setError('');
    try {
      if (mode === 'replace') await downloadBackup(); // a safety copy of what you have now
      const { data } = await api.post('/backup/restore', { data: file.data, mode, confirm: mode === 'replace' ? 'RESTORE' : undefined });
      try { clearApiCache(); } catch (e) { /* ignore */ }
      setDone(data);
      setReplaceOpen(false);
      setTyped('');
    } catch (err) {
      const d = err.response?.data;
      setError([d?.message || 'The restore did not work. Check your signal and try again.', ...((d?.problems || []).slice(0, 5))].join('\n'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2" data-backup-restore="1">
      <label className="btn-secondary w-full flex items-center justify-center gap-1.5 cursor-pointer text-sm">
        Restore from a backup file
        <input type="file" accept="application/json,.json" className="hidden" disabled={busy} onChange={(e) => pick(e.target.files && e.target.files[0])} data-restore-file="1" />
      </label>

      {error && <div className="rounded-lg px-3 py-2 text-xs bg-red-50 text-red-700 whitespace-pre-line" data-restore-error="1">{error}</div>}

      {file && !done && (
        <div className="rounded-lg border border-slate-200 p-3 space-y-3 text-xs" data-restore-panel="1">
          <div>
            <div className="font-medium text-ink-900">{file.name}</div>
            {file.exportedAt && <div className="text-slate-500">Made on {new Date(file.exportedAt).toLocaleString('en-GB')}</div>}
            <div className="mt-2 grid grid-cols-2 gap-x-3 text-slate-600">
              {file.counts.map((r) => <div key={r.k} className="flex justify-between"><span>{r.label}</span><b>{r.n}</b></div>)}
            </div>
          </div>

          <button onClick={() => run('merge')} disabled={busy} className="btn-primary w-full" data-restore-merge="1">
            {busy && !replaceOpen ? 'Restoring...' : 'Add what is missing (safe)'}
          </button>
          <p className="text-slate-400">Adds only the records you do not have now. Nothing you have is changed or removed. Use this first.</p>

          {!replaceOpen ? (
            <button onClick={() => setReplaceOpen(true)} disabled={busy} className="w-full text-red-600 font-medium py-1" data-restore-replace-open="1">Replace everything with this backup...</button>
          ) : (
            <div className="rounded-lg bg-red-50 p-3 space-y-2" data-restore-replace="1">
              <div className="text-red-700 font-medium">This removes everything in your account now and puts this backup in its place.</div>
              <div className="text-red-600">A safety copy of your current data is downloaded first. Type RESTORE to continue.</div>
              <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="RESTORE" data-restore-typed="1" />
              <button onClick={() => run('replace')} disabled={busy || typed !== 'RESTORE'} className="w-full rounded-lg bg-red-600 text-white py-2 font-semibold disabled:opacity-40" data-restore-replace-go="1">
                {busy ? 'Replacing...' : 'Replace everything now'}
              </button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="rounded-lg px-3 py-2 text-xs bg-green-50 text-green-800 space-y-2" data-restore-done="1">
          <div className="font-medium">{done.mode === 'replace' ? 'Your data was replaced with the backup.' : `Restored ${done.totalInserted} missing ${done.totalInserted === 1 ? 'record' : 'records'}.`}</div>
          <div className="grid grid-cols-4 gap-x-2 text-[11px]">
            <b>Item</b><b>Added</b><b>Had</b><b>Failed</b>
            {done.results.filter((r) => r.inFile > 0).map((r) => (
              <div key={r.key} className="contents"><span>{r.label}</span><span>{r.inserted}</span><span>{r.skipped}</span><span>{r.failed}</span></div>
            ))}
          </div>
          {(done.problems || []).length > 0 && <div className="text-amber-700 whitespace-pre-line">{done.problems.join('\n')}</div>}
          <button onClick={() => window.location.reload()} className="btn-primary w-full" data-restore-reload="1">Reload the app</button>
        </div>
      )}
    </div>
  );
}