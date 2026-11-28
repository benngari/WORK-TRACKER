import api from '../api/axios';

const KEY = 'wt_last_backup';
const SNOOZE = 'wt_backup_snooze';

export const lastBackupAt = () => {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch (e) { return 0; }
};
export const backupDue = (days = 7) => {
  try {
    if (Date.now() < (Number(localStorage.getItem(SNOOZE)) || 0)) return false;
  } catch (e) { /* ignore */ }
  return Date.now() - lastBackupAt() > days * 86400000;
};
export const snoozeBackup = () => {
  try { localStorage.setItem(SNOOZE, String(Date.now() + 86400000)); } catch (e) { /* ignore */ }
};
export const markBackedUp = () => {
  try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* ignore */ }
};

// downloads the full backup as a JSON file and remembers when
export async function downloadBackup() {
  const { data } = await api.get('/backup/export');
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `work-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  markBackedUp();
}