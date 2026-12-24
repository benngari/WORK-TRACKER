import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext.jsx';

// Every job, visit, payment, expense and casual record as one Excel workbook (one sheet each) for your accountant.
export default function ExcelExport() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const { data } = await api.get('/backup/excel-data');
      const sheets = [...data.sheets];
      try {
        const monthly = (await api.get('/profit?months=120')).data.months || [];
        if (monthly.length) {
          sheets.splice(1, 0, {
            name: 'Monthly',
            columns: [
              { key: 'month', label: 'Month' }, { key: 'jobIncome', label: 'Job payments received', type: 'money' }, { key: 'otherIncome', label: 'Other income', type: 'money' },
              { key: 'expensesRefunded', label: 'Expenses paid back', type: 'money' }, { key: 'expenses', label: 'Expenses', type: 'money' }, { key: 'netFares', label: 'Net fares', type: 'money' },
              { key: 'kept', label: 'What I kept', type: 'money' }, { key: 'visits', label: 'Visits', type: 'int' },
            ],
            rows: [...monthly].sort((a, b) => (a.month < b.month ? -1 : 1)),
          });
        }
      } catch (e) { /* the monthly sheet is optional */ }
      const { buildXlsx } = await import('../utils/xlsxWriter.js');
      const bytes = buildXlsx(sheets);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `work-tracker-data-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Excel file downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not make the Excel file');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1" data-excel-export="1">
      <button onClick={download} disabled={busy} className="btn-secondary w-full flex items-center justify-center gap-1.5 text-sm" data-excel-button="1">
        <FileSpreadsheet size={15} /> {busy ? 'Preparing...' : 'Download everything as Excel (.xlsx)'}
      </button>
      <p className="text-[11px] text-slate-400">One sheet each for jobs, visits, payments, expenses, other income, clients, sites and casual work. Handy for your accountant.</p>
    </div>
  );
}