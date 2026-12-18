import { useEffect, useState } from 'react';
import { Download, FileDown } from 'lucide-react';
import api from '../api/axios';
import { TableSkeleton } from './Skeletons.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatKES, formatDate } from '../utils/format.js';
import { downloadCSV } from '../utils/exportCsv.js';

// The unpaid balance you send a client: the jobs still owing, plus the expenses you paid for on those jobs
// (tape, insulation, cable ties...) that he must pay back, each with its description and amount.
export default function ClientBalanceReport() {
  const toast = useToast();
  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rows, setRows] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const allClients = clientId === 'all';

  useEffect(() => {
    api.get('/clients').then((res) => setClients(res.data));
  }, []);

  const load = () => {
    if (!clientId) {
      setRows([]);
      setExpenses([]);
      return;
    }
    setLoading(true);
    const params = {};
    if (!allClients) params.client = clientId;
    if (from) params.from = from;
    if (to) params.to = to;
    Promise.all([api.get('/reports/ledger', { params }), allClients ? Promise.resolve({ data: [] }) : api.get('/expenses')])
      .then(([ledger, exp]) => {
        setRows(ledger.data);
        setExpenses(exp.data);
      })
      .finally(() => setLoading(false));
  };
  useEffect(load, [clientId, from, to]);

  const client = allClients ? { name: 'All clients' } : clients.find((c) => c._id === clientId);

  // jobs still owing work, or still owing for expenses; an expense that is fully paid back is left out
  const unpaid = rows
    .filter((r) => r.balance > 0 || (r.materialsBalance || 0) > 0)
    .map((r) => {
      const open = (r.materials || []).filter((m) => m.covered < m.amount);
      return { ...r, materials: open, materialsTotal: open.reduce((s, m) => s + m.amount, 0) };
    });
  // every client with something pending, biggest first (used when "All clients" is chosen)
  const groups = [];
  const at = {};
  unpaid.forEach((r) => {
    const name = r.client || 'Unknown';
    if (at[name] === undefined) { at[name] = groups.length; groups.push({ name, rows: [], work: 0, exp: 0 }); }
    const g = groups[at[name]];
    g.rows.push(r);
    g.work += r.balance;
    g.exp += r.materialsBalance || 0;
  });
  groups.sort((a, b) => b.work + b.exp - (a.work + a.exp));
  const ordered = allClients ? groups.flatMap((g) => g.rows) : unpaid;
  const expenseLines = [];
  ordered.forEach((r) => r.materials.forEach((m) => expenseLines.push({ ...m, job: r })));
  const openClient = (name) => {
    const c = clients.find((x) => x.name === name);
    if (c) setClientId(c._id);
  };

  const totals = unpaid.reduce(
    (t, r) => ({
      callouts: t.callouts + (r.callouts || 0),
      expected: t.expected + r.expected,
      paid: t.paid + r.paid,
      balance: t.balance + r.balance,
      materials: t.materials + r.materialsTotal,
      materialsBalance: t.materialsBalance + (r.materialsBalance || 0),
    }),
    { callouts: 0, expected: 0, paid: 0, balance: 0, materials: 0, materialsBalance: 0 }
  );
  const due = totals.balance + totals.materialsBalance;

  // expenses on this client's jobs that are not on the report yet
  const jobIds = new Set(rows.map((r) => String(r.jobId)));
  const jobById = {};
  rows.forEach((r) => { jobById[String(r.jobId)] = r; });
  const notShown = expenses.filter((e) => jobIds.has(String(e.job)) && !e.billToClient);

  const addToReport = async (e) => {
    try {
      await api.put(`/expenses/${e._id}`, { billToClient: true });
      toast.success('Added to the report');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add it');
    }
  };

  const safeName = () => (client?.name || 'client').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const periodText = from || to ? `${from ? formatDate(from) : 'Start'} to ${to ? formatDate(to) : 'Today'}` : 'All dates';
  const today = new Date().toISOString().slice(0, 10);

  const downloadPdf = async () => {
    setBusy(true);
    try {
      if (allClients) {
        const { buildLedgerPdf } = await import('../utils/reportPdf.js');
        const doc = await buildLedgerPdf({ rows: ordered, filtersText: `All clients - unpaid balances | ${periodText}`, groupByClient: true });
        doc.save(`pending-balances-${today}.pdf`);
      } else {
        const { buildStatementPdf } = await import('../utils/statementPdf.js');
        let preparedBy = '';
        try { preparedBy = JSON.parse(localStorage.getItem('wt_user') || '{}').name || ''; } catch (e) { preparedBy = ''; }
        const doc = await buildStatementPdf({ clientName: client?.name || 'Client', periodText, rows: unpaid, totals, preparedBy, unpaidOnly: true });
        doc.save(`balance-${safeName()}-${today}.pdf`);
      }
    } catch (err) {
      toast.error('Could not create the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const downloadExcel = () => {
    const headers = ['Client', 'Type', 'Date', 'Site', 'Job Card', 'Description', 'Amount', 'Paid', 'Balance'];
    const data = [];
    const addRows = (list) => {
      list.forEach((r) => {
        data.push([r.client || '', 'Job', formatDate(r.jobDate), r.site || '', r.jobCardRef || '', `${r.callouts || 0} callout(s)`, r.expected, r.paid, r.balance]);
        (r.materials || []).forEach((m) => {
          data.push([r.client || '', 'Expense', formatDate(m.date), r.site || '', r.jobCardRef || '', m.description || m.category || '', m.amount, m.covered, m.amount - m.covered]);
        });
      });
    };
    if (allClients) {
      groups.forEach((g) => {
        addRows(g.rows);
        data.push([g.name, 'Client total', '', '', '', `TOTAL DUE - ${g.name}`, '', '', g.work + g.exp]);
      });
    } else {
      addRows(unpaid);
    }
    data.push(['', '', '', '', '', 'WORK BALANCE', '', '', totals.balance]);
    data.push(['', '', '', '', '', 'EXPENSES BALANCE', '', '', totals.materialsBalance]);
    data.push(['', '', '', '', '', 'TOTAL DUE', '', '', due]);
    downloadCSV(allClients ? `pending-balances-${today}.csv` : `balance-${safeName()}-${today}.csv`, headers, data);
  };

  return (
    <div className="space-y-4" data-client-balance="1">
      <div className="card flex flex-wrap items-end gap-3">
        <div className="min-w-[200px]">
          <label className="label">Client</label>
          <select className="input" value={clientId} onChange={(e) => setClientId(e.target.value)} data-cb-client="1">
            <option value="">Select a client...</option>
            <option value="all">All clients - every pending balance</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">From</label>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="flex gap-2 ml-auto">
          <button onClick={downloadExcel} disabled={!clientId || unpaid.length === 0} className="btn-secondary flex items-center gap-1.5" data-cb-excel="1">
            <Download size={15} /> Excel (CSV)
          </button>
          <button onClick={downloadPdf} disabled={!clientId || unpaid.length === 0 || busy} className="btn-primary flex items-center gap-1.5" data-cb-pdf="1">
            <FileDown size={15} /> {busy ? 'Preparing...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {!clientId ? (
        <div className="card text-center py-8 text-slate-400">Choose a client, or All clients, to see what is still owed to you.</div>
      ) : loading ? (
        <TableSkeleton rows={4} />
      ) : unpaid.length === 0 ? (
        <div className="card text-center py-8 text-slate-400" data-cb-clear="1">{allClients ? 'Nobody owes you anything right now.' : `${client?.name} owes you nothing right now.`}</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Work balance</div><div className="text-xl font-bold text-ink-900" data-cb-work="1">{formatKES(totals.balance)}</div></div>
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Expenses to pay back</div><div className="text-xl font-bold text-ink-900" data-cb-exp="1">{formatKES(totals.materialsBalance)}</div></div>
            <div className="card"><div className="text-[11px] font-semibold text-slate-400 uppercase mb-2">Total due</div><div className="text-xl font-bold text-amber-700" data-cb-due="1">{formatKES(due)}</div></div>
          </div>

          {allClients && (
            <div className="card p-0 overflow-x-auto" data-cb-clients="1">
              <div className="px-4 pt-3 text-sm font-semibold text-ink-900">Who owes you ({groups.length})</div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                    <th className="py-2.5 px-4">Client</th><th className="py-2.5 px-4 text-right">Jobs</th><th className="py-2.5 px-4 text-right">Work</th>
                    <th className="py-2.5 px-4 text-right">Expenses</th><th className="py-2.5 px-4 text-right">Total due</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.name} className="border-b border-slate-50 last:border-0" data-cb-client-row={g.name}>
                      <td className="py-2.5 px-4"><button type="button" onClick={() => openClient(g.name)} className="text-brand-600 font-medium text-left">{g.name}</button></td>
                      <td className="py-2.5 px-4 text-right">{g.rows.length}</td>
                      <td className="py-2.5 px-4 text-right">{formatKES(g.work)}</td>
                      <td className="py-2.5 px-4 text-right">{formatKES(g.exp)}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-amber-700">{formatKES(g.work + g.exp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="card p-0 overflow-x-auto">
            <div className="px-4 pt-3 text-sm font-semibold text-ink-900">Jobs not fully paid</div>
            <table className="w-full text-sm" data-cb-jobs="1">
              <thead>
                <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                  {allClients && <th className="py-2.5 px-4">Client</th>}
                  <th className="py-2.5 px-4">Date</th><th className="py-2.5 px-4">Site</th><th className="py-2.5 px-4">Job card</th>
                  <th className="py-2.5 px-4 text-right">Due</th><th className="py-2.5 px-4 text-right">Paid</th><th className="py-2.5 px-4 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {ordered.map((r) => (
                  <tr key={r.jobId} className="border-b border-slate-50 last:border-0">
                    {allClients && <td className="py-2.5 px-4 text-ink-800">{r.client}</td>}
                    <td className="py-2.5 px-4 text-slate-600">{formatDate(r.jobDate)}</td>
                    <td className="py-2.5 px-4 text-ink-800">{r.site || '-'}</td>
                    <td className="py-2.5 px-4 text-slate-600">{r.jobCardRef || '-'}</td>
                    <td className="py-2.5 px-4 text-right">{formatKES(r.expected)}</td>
                    <td className="py-2.5 px-4 text-right">{formatKES(r.paid)}</td>
                    <td className="py-2.5 px-4 text-right font-medium">{formatKES(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {expenseLines.length > 0 && (
            <div className="card p-0 overflow-x-auto">
              <div className="px-4 pt-3 text-sm font-semibold text-ink-900">Expenses I paid for on these jobs</div>
              <table className="w-full text-sm" data-cb-expenses="1">
                <thead>
                  <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                    {allClients && <th className="py-2.5 px-4">Client</th>}
                    <th className="py-2.5 px-4">Date</th><th className="py-2.5 px-4">Job</th><th className="py-2.5 px-4">What I bought</th>
                    <th className="py-2.5 px-4 text-right">Amount</th><th className="py-2.5 px-4 text-right">Still owed</th>
                  </tr>
                </thead>
                <tbody>
                  {expenseLines.map((m, i) => (
                    <tr key={i} className="border-b border-slate-50 last:border-0">
                      {allClients && <td className="py-2.5 px-4 text-ink-800">{m.job.client}</td>}
                      <td className="py-2.5 px-4 text-slate-600">{formatDate(m.date)}</td>
                      <td className="py-2.5 px-4 text-ink-800">{m.job.site || '-'}<div className="text-xs text-slate-400" data-expense-jobinfo="1">{[m.job.jobCardRef && `Job card ${m.job.jobCardRef}`, m.job.jobDate && `Visit ${formatDate(m.job.jobDate)}`].filter(Boolean).join(' - ')}</div></td>
                      <td className="py-2.5 px-4 text-slate-600">{m.description || m.category}</td>
                      <td className="py-2.5 px-4 text-right">{formatKES(m.amount)}</td>
                      <td className="py-2.5 px-4 text-right font-medium">{formatKES(m.amount - m.covered)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {clientId && !allClients && !loading && notShown.length > 0 && (
        <div className="card space-y-2" data-cb-notshown="1">
          <div className="text-sm font-semibold text-ink-900">Other expenses on {client?.name}'s jobs - not on this report</div>
          <div className="text-xs text-slate-500">If he should pay these back, add them and they will appear on the PDF and the Excel sheet.</div>
          {notShown.map((e) => (
            <div key={e._id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-600">
                {formatDate(e.date)} - {e.description || e.category} ({(jobById[String(e.job)] || {}).site || 'job'}) - <b className="text-ink-900">{formatKES(e.amount)}</b>
              </span>
              <button type="button" onClick={() => addToReport(e)} className="text-brand-600 text-xs font-medium shrink-0" data-cb-add="1">Add to report</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}