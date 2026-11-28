import { useState } from 'react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext.jsx';

// Settings block: email me last month's numbers on the 1st, or open them in WhatsApp.
export default function MonthlySummarySettings({ settings, setSettings }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  let email = '';
  try { email = JSON.parse(localStorage.getItem('wt_user') || '{}').email || ''; } catch (e) { email = ''; }

  const emailNow = async () => {
    setBusy('email');
    try {
      const { data } = await api.post('/summary/email-me');
      toast.success(`Sent to ${data.to}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send the email');
    } finally {
      setBusy('');
    }
  };

  const whatsapp = async () => {
    setBusy('whatsapp');
    try {
      const { data } = await api.get('/summary/preview');
      let phone = String(settings.businessPhone || '').replace(/\D/g, '');
      if (phone.startsWith('0')) phone = `254${phone.slice(1)}`;
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(data.text)}`, '_blank');
    } catch (err) {
      toast.error('Could not build the summary');
    } finally {
      setBusy('');
    }
  };

  return (
    <div data-monthly-summary="1" className="space-y-2 border-t border-slate-100 pt-4">
      <div className="text-sm font-semibold text-ink-900">Monthly summary</div>
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" className="mt-0.5" checked={!!settings.monthlySummaryEmail} onChange={(e) => setSettings({ ...settings, monthlySummaryEmail: e.target.checked })} data-summary-toggle="1" />
        <span>Email me last month's income, expenses and what I kept on the 1st of each month{email ? ` (to ${email})` : ''}</span>
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={emailNow} disabled={!!busy} className="text-brand-600 text-xs font-medium" data-summary-email="1">{busy === 'email' ? 'Sending...' : 'Email me last month now'}</button>
        <button type="button" onClick={whatsapp} disabled={!!busy} className="text-brand-600 text-xs font-medium" data-summary-whatsapp="1">{busy === 'whatsapp' ? 'Preparing...' : 'Open last month in WhatsApp'}</button>
      </div>
      <p className="text-xs text-slate-400">WhatsApp opens with the message ready to send; it cannot be sent by itself. Save Settings after changing the tick box.</p>
    </div>
  );
}