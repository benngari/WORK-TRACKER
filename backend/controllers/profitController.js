const Job = require('../models/Job');
const Attendance = require('../models/Attendance');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');
const { batchComputeFinancials } = require('./jobController');

// Kenya is UTC+3: a payment at 01:00 on the 1st belongs to the new month
const monthKey = (d) => new Date(new Date(d).getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Month by month numbers for the last `count` months, newest first.
// kept = job payments + other income + expenses refunded - expenses - (fares spent - fares reimbursed)
async function computeMonths(owner, count) {
  const [jobs, payments, allocs, expenses, income, attendance] = await Promise.all([
    Job.find({ owner, deletedAt: null }).select('_id').lean(),
    Payment.find({ owner }).select('receivedDate').lean(),
    PaymentAllocation.find({ owner }).select('payment job amount allocationType').lean(),
    Expense.find({ owner }).select('date amount').lean(),
    OtherIncome.find({ owner }).select('date amount').lean(),
    Attendance.find({ owner }).select('job date fare').lean(),
  ]);
  const live = new Set(jobs.map((j) => String(j._id)));
  const paymentMonth = {};
  payments.forEach((p) => { if (p.receivedDate) paymentMonth[String(p._id)] = monthKey(p.receivedDate); });

  // the list of months, newest first
  const keys = [];
  const [y, m] = monthKey(Date.now()).split('-').map(Number);
  for (let i = 0; i < count; i += 1) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  const rows = {};
  keys.forEach((k) => {
    rows[k] = { month: k, jobIncome: 0, otherIncome: 0, expensesRefunded: 0, expenses: 0, faresSpent: 0, faresReimbursed: 0, visits: 0 };
  });

  allocs.forEach((a) => {
    if (!live.has(String(a.job))) return;
    const row = rows[paymentMonth[String(a.payment)]];
    if (!row) return;
    if (a.allocationType === 'Fare') row.faresReimbursed += a.amount;
    else if (a.allocationType === 'Expense') row.expensesRefunded += a.amount;
    else row.jobIncome += a.amount;
  });
  income.forEach((i) => { const row = i.date && rows[monthKey(i.date)]; if (row) row.otherIncome += i.amount; });
  expenses.forEach((e) => { const row = e.date && rows[monthKey(e.date)]; if (row) row.expenses += e.amount; });
  attendance.forEach((a) => {
    if (!live.has(String(a.job))) return;
    const row = a.date && rows[monthKey(a.date)];
    if (!row) return;
    row.visits += 1;
    row.faresSpent += a.fare || 0;
  });

  return keys.map((k) => {
    const r = rows[k];
    const out = {
      month: k,
      jobIncome: round(r.jobIncome),
      otherIncome: round(r.otherIncome),
      expensesRefunded: round(r.expensesRefunded),
      expenses: round(r.expenses),
      faresSpent: round(r.faresSpent),
      faresReimbursed: round(r.faresReimbursed),
      visits: r.visits,
    };
    out.netFares = round(out.faresSpent - out.faresReimbursed);
    out.kept = round(out.jobIncome + out.otherIncome + out.expensesRefunded - out.expenses - out.netFares);
    return out;
  });
}
exports.computeMonths = computeMonths;
exports.monthKey = monthKey;

exports.monthly = async (req, res) => {
  try {
    const count = Math.min(Math.max(parseInt(req.query.months, 10) || 12, 1), 36);
    res.json({ months: await computeMonths(req.user.id, count) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the monthly profit view', error: err.message });
  }
};

// The year in one go, set beside the year before: totals, busiest month, best client and slowest-paying client.
exports.year = async (req, res) => {
  try {
    const owner = req.user.id;
    const thisYear = Number(monthKey(Date.now()).slice(0, 4));
    const year = Math.min(Math.max(parseInt(req.query.year, 10) || thisYear, thisYear - 5), thisYear);
    const all = await computeMonths(owner, (thisYear - year + 2) * 12);
    const sumYear = (y) => {
      const t = { jobIncome: 0, otherIncome: 0, expensesRefunded: 0, expenses: 0, faresSpent: 0, faresReimbursed: 0, netFares: 0, kept: 0, visits: 0 };
      all.filter((r) => r.month.startsWith(String(y))).forEach((r) => Object.keys(t).forEach((k) => { t[k] += r[k]; }));
      Object.keys(t).forEach((k) => { t[k] = round(t[k]); });
      t.earned = round(t.jobIncome + t.otherIncome);
      return t;
    };
    const months = [];
    for (let m = 1; m <= 12; m += 1) {
      const key = `${year}-${String(m).padStart(2, '0')}`;
      months.push(all.find((r) => r.month === key) || { month: key, jobIncome: 0, otherIncome: 0, expenses: 0, netFares: 0, kept: 0, visits: 0 });
    }
    const busiest = months.reduce((b, r) => (r.visits > (b ? b.visits : 0) ? r : b), null);
    const bestMonth = months.reduce((b, r) => (r.kept > (b ? b.kept : 0) ? r : b), null);

    // best client = the most money received from him in the year; slowest payer = longest average wait to be fully paid
    const [jobs, payments, allocs] = await Promise.all([
      Job.find({ owner, deletedAt: null }).populate('client', 'name').lean(),
      Payment.find({ owner }).select('receivedDate').lean(),
      PaymentAllocation.find({ owner }).select('payment job amount allocationType').lean(),
    ]);
    const clientOfJob = {};
    jobs.forEach((j) => { clientOfJob[String(j._id)] = j.client ? { id: String(j.client._id), name: j.client.name } : null; });
    const paidIn = {};
    payments.forEach((p) => { if (p.receivedDate && monthKey(p.receivedDate).startsWith(String(year))) paidIn[String(p._id)] = true; });
    const received = {};
    allocs.forEach((a) => {
      if ((a.allocationType || 'Payment') !== 'Payment' || !paidIn[String(a.payment)]) return;
      const c = clientOfJob[String(a.job)];
      if (c) received[c.id] = { name: c.name, amount: (received[c.id] ? received[c.id].amount : 0) + a.amount };
    });
    const bestClient = Object.values(received).sort((a, b) => b.amount - a.amount)[0] || null;

    const fin = await batchComputeFinancials(jobs, owner);
    const waits = {};
    fin.forEach((j) => {
      if (j.paymentStatus !== 'Paid' || !j.lastVisit || !j.lastPaidDate || !j.client) return;
      if (monthKey(j.lastPaidDate).slice(0, 4) !== String(year)) return;
      const days = Math.max(0, Math.round((new Date(j.lastPaidDate) - new Date(j.lastVisit)) / 86400000));
      const w = waits[String(j.client._id)] || (waits[String(j.client._id)] = { name: j.client.name, sum: 0, jobs: 0 });
      w.sum += days;
      w.jobs += 1;
    });
    const slowest = Object.values(waits).map((w) => ({ name: w.name, avgDays: Math.round(w.sum / w.jobs), jobs: w.jobs })).sort((a, b) => b.avgDays - a.avgDays)[0] || null;

    res.json({
      year,
      prevYear: year - 1,
      totals: sumYear(year),
      prev: sumYear(year - 1),
      months,
      busiestMonth: busiest && busiest.visits > 0 ? { month: busiest.month, visits: busiest.visits } : null,
      bestMonth: bestMonth && bestMonth.kept > 0 ? { month: bestMonth.month, kept: bestMonth.kept } : null,
      bestClient: bestClient ? { name: bestClient.name, received: round(bestClient.amount) } : null,
      slowestClient: slowest,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the year in review', error: err.message });
  }
};

const dayKey = (d) => new Date(new Date(d).getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const siteText = (site) => {
  if (!site) return null;
  return site.siteType === 'Bank' ? [site.bankName, site.branch].filter(Boolean).join(' - ') : site.siteName;
};
const speedLabel = (paidJobs, avg) => {
  if (paidJobs < 2) return 'Not enough data';
  if (avg <= 14) return 'Fast';
  if (avg <= 30) return 'Normal';
  return 'Slow';
};

// Which sites and clients are worth the trip: what a visit leaves you after fares and unrecovered expenses,
// plus how quickly each client pays.
// kept = work earned - (fares spent - fares reimbursed) - (expenses - expenses refunded)
exports.ranking = async (req, res) => {
  try {
    const owner = req.user.id;
    const months = Math.max(0, parseInt(req.query.months, 10) || 0);
    const cutoff = months ? Date.now() - months * 30.4 * 86400000 : 0;

    const jobs = await Job.find({ owner, deletedAt: null }).populate('client').populate('site').lean();
    const fin = await batchComputeFinancials(jobs, owner);
    const refunds = await PaymentAllocation.find({ owner, allocationType: 'Expense' }).select('job amount').lean();
    const refundByJob = {};
    refunds.forEach((a) => { refundByJob[String(a.job)] = (refundByJob[String(a.job)] || 0) + a.amount; });

    const sites = {};
    const clients = {};
    const add = (map, key, name, j, m) => {
      const r = map[key] || (map[key] = { key, name, jobs: 0, visits: 0, earned: 0, received: 0, outstanding: 0, netFares: 0, netExpenses: 0, paidJobs: 0, daySum: 0, waitingJobs: 0, oldestWaitingDays: 0 });
      r.jobs += 1;
      r.visits += m.visits;
      r.earned += m.earned;
      r.received += m.received;
      r.outstanding += m.outstanding;
      r.netFares += m.netFares;
      r.netExpenses += m.netExpenses;
      if (m.daysToPay !== null) { r.paidJobs += 1; r.daySum += m.daysToPay; }
      if (m.waitingDays !== null) { r.waitingJobs += 1; r.oldestWaitingDays = Math.max(r.oldestWaitingDays, m.waitingDays); }
    };

    fin.forEach((j) => {
      if (cutoff && !(j.lastVisit && new Date(j.lastVisit).getTime() >= cutoff)) return;
      const faresSpent = (j.attendance || []).reduce((sum, a) => sum + (a.fare || 0), 0);
      const lastVisit = j.lastVisit ? new Date(j.lastVisit).getTime() : null;
      const lastPaid = j.lastPaidDate ? new Date(j.lastPaidDate).getTime() : null;
      const m = {
        visits: j.attendanceCount || 0,
        earned: j.expected || 0,
        received: j.paid || 0,
        outstanding: Math.max(0, j.outstanding || 0),
        netFares: faresSpent - (j.fareReceived || 0),
        netExpenses: (j.expensesTotal || 0) - (refundByJob[String(j._id)] || 0),
        daysToPay: j.paymentStatus === 'Paid' && lastVisit && lastPaid ? Math.max(0, Math.round((lastPaid - lastVisit) / 86400000)) : null,
        waitingDays: (j.outstanding || 0) > 0 && lastVisit ? Math.max(0, Math.floor((Date.now() - lastVisit) / 86400000)) : null,
      };
      add(sites, j.site ? String(j.site._id) : 'none', siteText(j.site) || 'No site', j, m);
      add(clients, j.client ? String(j.client._id) : 'none', (j.client && j.client.name) || 'No client', j, m);
    });

    const finish = (map, withSpeed) =>
      Object.values(map)
        .map((r) => {
          const kept = r.earned - r.netFares - r.netExpenses;
          const out = {
            key: r.key, name: r.name, jobs: r.jobs, visits: r.visits,
            earned: round(r.earned), received: round(r.received), outstanding: round(r.outstanding),
            netFares: round(r.netFares), netExpenses: round(r.netExpenses), kept: round(kept),
            perVisit: r.visits ? Math.round(kept / r.visits) : null,
          };
          if (withSpeed) {
            const avg = r.paidJobs ? Math.round(r.daySum / r.paidJobs) : null;
            Object.assign(out, { avgDaysToPay: avg, paidJobs: r.paidJobs, waitingJobs: r.waitingJobs, oldestWaitingDays: r.oldestWaitingDays, speed: speedLabel(r.paidJobs, avg) });
          }
          return out;
        })
        .sort((a, b) => (b.perVisit === null) - (a.perVisit === null) || (b.perVisit || 0) - (a.perVisit || 0));

    res.json({ sites: finish(sites, false), clients: finish(clients, true) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the ranking', error: err.message });
  }
};

// End of day: the visits you did, the fares and expenses you spent, and the money you received, for one day.
exports.today = async (req, res) => {
  try {
    const owner = req.user.id;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : dayKey(Date.now());
    const start = new Date(`${date}T00:00:00+03:00`);
    const range = { $gte: start, $lt: new Date(start.getTime() + 86400000) };

    const [attendance, payments, income, expenses] = await Promise.all([
      Attendance.find({ owner, date: range })
        .populate({ path: 'job', select: 'jobCardRef jobType client site deletedAt', populate: [{ path: 'client', select: 'name' }, { path: 'site', select: 'siteName bankName branch siteType' }] })
        .lean(),
      Payment.find({ owner, receivedDate: range }).populate('mpesaTransaction', 'transactionCode sender').lean(),
      OtherIncome.find({ owner, date: range }).lean(),
      Expense.find({ owner, date: range }).lean(),
    ]);

    const visits = attendance
      .filter((a) => a.job && !a.job.deletedAt)
      .map((a) => ({
        client: (a.job.client && a.job.client.name) || '-',
        site: siteText(a.job.site) || '-',
        jobCardRef: a.job.jobCardRef || '',
        shift: a.shift, startTime: a.startTime || '', endTime: a.endTime || '',
        rate: a.rate || 0, fare: a.fare || 0,
      }));
    const received = payments.map((p) => ({
      amount: p.amount, method: p.method,
      reference: (p.mpesaTransaction && p.mpesaTransaction.transactionCode) || p.reference || '',
      sender: (p.mpesaTransaction && p.mpesaTransaction.sender) || '',
    }));
    const sum = (list, f) => list.reduce((t, x) => t + (Number(f(x)) || 0), 0);
    const out = {
      date,
      visits,
      visitsCount: visits.length,
      earned: sum(visits, (v) => v.rate),
      faresSpent: sum(visits, (v) => v.fare),
      received,
      receivedTotal: sum(received, (r) => r.amount),
      otherIncome: income.map((i) => ({ amount: i.amount, source: i.source, description: i.description || '' })),
      otherIncomeTotal: sum(income, (i) => i.amount),
      expenses: expenses.map((e) => ({ amount: e.amount, category: e.category, description: e.description || '' })),
      expensesTotal: sum(expenses, (e) => e.amount),
    };
    out.net = out.receivedTotal + out.otherIncomeTotal - out.faresSpent - out.expensesTotal;
    res.json(out);
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the end-of-day summary', error: err.message });
  }
};