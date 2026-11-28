import { useState } from 'react';
import { Link } from 'react-router-dom';
import { backupDue, lastBackupAt, snoozeBackup, downloadBackup } from '../utils/backup.js';

// Dashboard nudge: shown when the last backup is more than a week old.
export default function BackupReminder() {
  const [show, setShow] = useState(backupDue());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!show) return null;

  const last = lastBackupAt();
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;

  const now = async () => {
    setBusy(true);
    setError('');
    try {
      await downloadBackup();
      setShow(false);
    } catch (e) {
      setError('Could not make the backup - check your signal and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card bg-amber-50 border-amber-100 space-y-2" data-backup-reminder="1">
      <div className="font-semibold text-amber-800 text-sm">Time for your weekly backup</div>
      <div className="text-xs text-amber-700">
        {days === null ? 'No backup has been made on this phone yet.' : `Your last backup from this phone was ${days} day(s) ago.`}
      </div>
      {error && <div className="text-xs text-red-600">{error}</div>}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={now} disabled={busy} className="btn-primary" data-backup-now="1">{busy ? 'Preparing...' : 'Download backup now'}</button>
        <button onClick={() => { snoozeBackup(); setShow(false); }} className="text-xs text-amber-800 font-medium" data-backup-later="1">Remind me tomorrow</button>
        <Link to="/settings" className="text-xs text-amber-800 font-medium">Check a backup file</Link>
      </div>
    </div>
  );
}