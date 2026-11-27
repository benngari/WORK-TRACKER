const Job = require('../models/Job');
const Attendance = require('../models/Attendance');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');

// Kenya is UTC+3: a payment at 01:00 on the 1st belongs to the new month
const monthKey = (d) => new Date(new Date(d).getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Month by month: what came in, what went out, and what you actually kept.
// kept = job payments + other income + expenses refunded - expenses - (fares spent - fares reimbursed)
exports.monthly = async (req, res) => {
  try {
    const owner = req.user.id;
    const count = Math.min(Math.max(parseInt(req.query.months, 10) || 12, 1), 36);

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

    const list = keys.map((k) => {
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

    res.json({ months: list });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the monthly profit view', error: err.message });
  }
};