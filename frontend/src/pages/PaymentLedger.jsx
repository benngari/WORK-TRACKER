import { Fragment, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Printer, FileDown } from 'lucide-react';
import api from '../api/axios';
import { TableSkeleton } from '../components/Skeletons.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { SortTh, useSort } from '../components/SortHeader.jsx';
import { formatKES, formatDate } from '../utils/format.js';
import { downloadCSV } from '../utils/exportCsv.js';

const time = (d) => (d ? new Date(d).getTime() : null);

export default function PaymentLedger() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ client: '', status: '', from: '', to: '' });
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { sorted, sort, toggle } = useSort(rows, 'jobDate', 'desc', {
    jobDate: (r) => time(r.jobDate),
    paymentDueDate: (r) => time(r.paymentDueDate),
    paidOn: (r) => time(r.paidOn),
  });

  const load = () => {
    setLoading(true);
    const params = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });
    Promise.all([api.get('/reports/ledger', { params }), api.get('/clients')])
      .then(([l, c]) => { setRows(l.data); setClients(c.data); })
      .finally(() => setLoading(false));
  };

  useEffect(load, [filters]);

  const totals = rows.reduce(
    (acc, r) => ({ expected: acc.expected + r.expected, paid: acc.paid + r.paid, balance: acc.balance + r.balance, materials: acc.materials + (r.materialsTotal || 0), materialsBalance: acc.materialsBalance + (r.materialsBalance || 0) }),
    { expected: 0, paid: 0, balance: 0, materials: 0, materialsBalance: 0 }
  );

  const handleExportCSV = () => {
    const headers = ['Job Date', 'Client', 'Site', 'Job Card', 'Callouts', 'Expected', 'Paid', 'Balance', 'Paid On', 'Payment Due Date', 'Status'];
    const csvRows = sorted.flatMap((r) => [
      [
        formatDate(r.jobDate),
        r.client || '',
        r.site || '',
        r.jobCardRef || '',
        r.callouts,
        r.expected,
        r.paid,
        r.balance,
        (r.paidDates || []).map((p) => formatDate(p.date)).join('; ') || formatDate(r.paidOn),
        formatDate(r.paymentDueDate),
        r.status,
      ],
      ...(r.materials || []).map((m) => [
        formatDate(m.date), r.client || '', r.site || '', r.jobCardRef || '', `Expense: ${m.description || m.category || ''}`, m.amount, m.covered, m.amount - m.covered, '', '',
        m.covered >= m.amount ? 'Paid' : m.covered > 0 ? 'Partially Paid' : 'Pending',
      ]),
    ]);
    if (totals.materials > 0) csvRows.push(['', '', '', '', 'TOTAL DUE (work + expenses)', '', '', totals.balance + totals.materialsBalance, '', '', '']);
    downloadCSV(`payment-ledger-${new Date().toISOString().slice(0, 10)}.csv`, headers, csvRows);
  };

  const handleDownloadPdf = async () => {
    const { buildLedgerPdf } = await import('../utils/reportPdf.js');
    const clientName = clients.find((c) => c._id === filters.client)?.name || 'All clients';
    const dates = filters.from || filters.to ? `${filters.from ? formatDate(filters.from) : 'start'} to ${filters.to ? formatDate(filters.to) : 'today'}` : 'All dates';
    const doc = await buildLedgerPdf({ rows: sorted, filtersText: `${clientName} | ${filters.status || 'All statuses'} | ${dates}`, groupByClient: true });
    doc.save(`payment-ledger-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const th = 'py-2.5 px-4';

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap gap-3 no-print">
        <div className="md:hidden w-full flex flex-wrap items-center gap-2" data-filter-bar="1">
          <button type="button" onClick={() => setFiltersOpen((o) => !o)} className="btn-secondary" aria-expanded={filtersOpen}>{filtersOpen ? 'Hide filters' : 'Filters'}</button>
          {filters.client && <span className="inline-flex items-center rounded-full bg-brand-50 text-brand-700 text-xs font-semibold px-2.5 py-1">{(clients.find((c) => c._id === filters.client) || {}).name}</span>}
          {filters.status && <span className="inline-flex items-center rounded-full bg-brand-50 text-brand-700 text-xs font-semibold px-2.5 py-1">{filters.status}</span>}
          {(filters.from || filters.to) && <span className="inline-flex items-center rounded-full bg-brand-50 text-brand-700 text-xs font-semibold px-2.5 py-1">{filters.from || 'Start'} to {filters.to || 'Today'}</span>}
        </div>
        <select className={`input max-w-xs w-full md:w-auto ${filtersOpen ? '' : 'hidden'} md:block`} value={filters.client} onChange={(e) => setFilters({ ...filters, client: e.target.value })}>
          <option value="">All Clients</option>
          {clients.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className={`input max-w-xs w-full md:w-auto ${filtersOpen ? '' : 'hidden'} md:block`} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Statuses</option>
          <option>Pending</option>
          <option>Partially Paid</option>
          <option>Paid</option>
          <option>Overpaid</option>
        </select>
        <input type="date" className={`input max-w-xs w-full md:w-auto ${filtersOpen ? '' : 'hidden'} md:block`} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <input type="date" className={`input max-w-xs w-full md:w-auto ${filtersOpen ? '' : 'hidden'} md:block`} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        <div className="fixed bottom-[72px] inset-x-0 z-20 flex gap-2 border-t border-slate-200 bg-white p-3 md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:ml-auto no-print" data-ledger-actions="1">
          <button onClick={handleExportCSV} className="btn-secondary flex items-center gap-1.5">
            <Download size={15} /> Export CSV
          </button>
          <button onClick={handleDownloadPdf} className="btn-primary flex items-center gap-1.5">
            <FileDown size={15} /> Download PDF
          </button>
          <button onClick={() => window.print()} className="btn-secondary hidden md:flex items-center gap-1.5">
            <Printer size={15} /> Print / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="card"><div className="text-xs text-slate-400 uppercase">Total Expected</div><div className="text-xl font-bold">{formatKES(totals.expected)}</div></div>
        <div className="card"><div className="text-xs text-slate-400 uppercase">Total Paid</div><div className="text-xl font-bold text-brand-600">{formatKES(totals.paid)}</div></div>
        <div className="card"><div className="text-xs text-slate-400 uppercase">Total Balance</div><div className="text-xl font-bold text-amber-600">{formatKES(totals.balance)}</div></div>
        {(totals.materials > 0 || totals.materialsBalance > 0) && (
          <>
            <div className="card" data-ledger-exp="1"><div className="text-xs text-slate-400 uppercase mb-1">Expenses to pay back</div><div className="text-xl font-bold text-amber-600">{formatKES(totals.materialsBalance)}</div></div>
            <div className="card" data-ledger-due="1"><div className="text-xs text-slate-400 uppercase mb-1">Total due (work + expenses)</div><div className="text-xl font-bold text-amber-700">{formatKES(totals.balance + totals.materialsBalance)}</div></div>
          </>
        )}
      </div>

      {!loading && (
        <div className="md:hidden space-y-3" data-ledger-cards="1">
          {sorted.map((r) => (
            <div key={r.jobId} onClick={() => navigate(`/jobs/${r.jobId}`)} className="card cursor-pointer space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-ink-900">{r.site || r.client}</div>
                  <div className="text-xs text-slate-500">{r.client} - {formatDate(r.jobDate)}{r.jobCardRef ? ` - ${r.jobCardRef}` : ''}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div><div className="text-[11px] text-slate-500 uppercase">Expected</div><div className="font-semibold">{formatKES(r.expected)}</div></div>
                <div><div className="text-[11px] text-slate-500 uppercase">Paid</div><div className="font-semibold text-brand-600">{formatKES(r.paid)}</div></div>
                <div><div className="text-[11px] text-slate-500 uppercase">Balance</div><div className="font-semibold text-amber-600">{formatKES(r.balance)}</div></div>
              </div>
              {(r.materials || []).map((m, i) => (
                <div key={i} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600" data-card-expense="1">
                  <span>Expense: {m.description || m.category}</span>
                  <span className="font-semibold">{formatKES(m.amount)} {m.covered >= m.amount ? 'paid' : m.covered > 0 ? `${formatKES(m.covered)} paid` : 'unpaid'}</span>
                </div>
              ))}
            </div>
          ))}
          {rows.length === 0 && <div className="card text-center py-8 text-sm text-slate-400">No records match these filters.</div>}
          <div className="h-16" aria-hidden="true" />
        </div>
      )}

      {loading ? (
        <TableSkeleton />
      ) : (
        <div className="card p-0 overflow-x-auto hidden md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-100">
                <SortTh label="Job Date" k="jobDate" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Client" k="client" sort={sort} onSort={toggle} className={th} />
                <SortTh label="Site" k="site" sort={sort} onSort={toggle} className={th} />
                <th className={th}>Job Card</th>
                <SortTh label="Callouts" k="callouts" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Expected" k="expected" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Paid" k="paid" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Balance" k="balance" sort={sort} onSort={toggle} firstDir="desc" className={th} />
                <SortTh label="Paid On" k="paidOn" sort={sort} onSort={toggle} className={th} />
                <SortTh label="Due Date" k="paymentDueDate" sort={sort} onSort={toggle} className={th} />
                <SortTh label="Status" k="status" sort={sort} onSort={toggle} className={th} />
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <Fragment key={r.jobId}>
                <tr className="border-b border-slate-50 last:border-0 hover:bg-slate-50 cursor-pointer" onClick={() => navigate(`/jobs/${r.jobId}`)}>
                  <td className="py-2.5 px-4">{formatDate(r.jobDate)}</td>
                  <td className="py-2.5 px-4 font-medium text-ink-900">{r.client}</td>
                  <td className="py-2.5 px-4 text-slate-600">{r.site}</td>
                  <td className="py-2.5 px-4 text-slate-600">{r.jobCardRef || '-'}</td>
                  <td className="py-2.5 px-4 text-slate-600">{r.callouts}</td>
                  <td className="py-2.5 px-4">{formatKES(r.expected)}</td>
                  <td className="py-2.5 px-4">{formatKES(r.paid)}</td>
                  <td className="py-2.5 px-4 font-medium text-amber-600">{formatKES(r.balance)}</td>
                  <td className="py-2.5 px-4 text-slate-600">{(r.paidDates || []).length ? r.paidDates.map((p, i) => <div key={i}>{formatDate(p.date)}</div>) : '-'}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(r.paymentDueDate)}</td>
                  <td className="py-2.5 px-4"><StatusBadge status={r.status} /></td>
                </tr>
                {(r.materials || []).length > 0 && (
                  <tr className="border-b border-slate-50 bg-slate-50/60" data-ledger-expenses="1">
                    <td className="py-2 px-4" colSpan={11}>
                      <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Expenses to pay back</div>
                      {r.materials.map((m, i) => (
                        <div key={i} className="flex justify-between gap-3 text-sm text-slate-600">
                          <span>{formatDate(m.date)} - {m.description || m.category}</span>
                          <span>
                            {formatKES(m.amount)}{' '}
                            <span className="text-xs text-slate-400">({m.covered >= m.amount ? 'paid' : m.covered > 0 ? `${formatKES(m.covered)} paid` : 'unpaid'})</span>
                          </span>
                        </div>
                      ))}
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <div className="text-center py-8 text-sm text-slate-400">No records match these filters.</div>}
        </div>
      )}
    </div>
  );
}