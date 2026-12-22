const Job = require('../models/Job');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');
const Casual = require('../models/Casual');
const CasualWork = require('../models/CasualWork');
const CasualPay = require('../models/CasualPay');
const { billedMaterials } = require('../utils/materials');
const { batchComputeFinancials } = require('./jobController');
const { answerQuestion } = require('../utils/askData');

const siteText = (site) => {
  if (!site) return '';
  return site.siteType === 'Bank' ? [site.bankName, site.branch].filter(Boolean).join(' - ') : site.siteName || '';
};

// POST /api/ask  { question } -> an answer built from this owner's own records
exports.ask = async (req, res) => {
  try {
    const owner = req.user.id;
    const question = String((req.body && req.body.question) || '').trim().slice(0, 300);
    if (!question) return res.status(400).json({ message: 'Type a question first' });

    const jobsRaw = await Job.find({ owner, deletedAt: null }).populate('client').populate('site').lean();
    const fin = await batchComputeFinancials(jobsRaw, owner);
    const materials = await billedMaterials(owner, fin.map((j) => j._id));

    const info = {};
    const clients = {};
    const jobs = fin.map((j) => {
      const dates = (j.attendance || []).map((a) => new Date(a.date).getTime()).sort((a, b) => a - b);
      const clientId = j.client ? String(j.client._id) : '';
      if (clientId) clients[clientId] = { id: clientId, name: j.client.name };
      const row = {
        id: String(j._id),
        clientId,
        clientName: j.client ? j.client.name : 'No client',
        siteLabel: siteText(j.site),
        jobCardRef: j.jobCardRef || '',
        firstVisit: dates.length ? new Date(dates[0]) : j.createdAt,
        lastVisit: dates.length ? new Date(dates[dates.length - 1]) : j.createdAt,
        expected: j.expected,
        paid: j.paid,
        balance: j.outstanding,
        materialsBalance: (materials[String(j._id)] || {}).balance || 0,
      };
      info[row.id] = row;
      return row;
    });

    const visits = [];
    fin.forEach((j) => {
      const r = info[String(j._id)];
      (j.attendance || []).forEach((a) => visits.push({ date: a.date, fare: a.fare || 0, clientId: r.clientId, clientName: r.clientName, siteLabel: r.siteLabel }));
    });

    const [payments, allocs, expensesRaw, income, casualsRaw, work, pays] = await Promise.all([
      Payment.find({ owner }).select('receivedDate').lean(),
      PaymentAllocation.find({ owner }).select('payment job amount allocationType').lean(),
      Expense.find({ owner }).select('date amount category description job').lean(),
      OtherIncome.find({ owner }).select('date amount').lean(),
      Casual.find({ owner }).select('name').lean(),
      CasualWork.find({ owner }).select('casual date days amount').lean(),
      CasualPay.find({ owner }).select('casual date amount').lean(),
    ]);

    const payDate = {};
    payments.forEach((p) => { payDate[String(p._id)] = p.receivedDate; });
    const paymentRows = [];
    allocs.forEach((a) => {
      const r = info[String(a.job)];
      if (!r) return; // a removed job
      paymentRows.push({ date: payDate[String(a.payment)], amount: a.amount, type: a.allocationType === 'Fare' ? 'Fare' : a.allocationType === 'Expense' ? 'Expense' : 'Payment', clientId: r.clientId, clientName: r.clientName, siteLabel: r.siteLabel });
    });

    const expenses = expensesRaw.map((e) => ({ date: e.date, amount: e.amount, category: e.category, description: e.description || '', clientId: e.job && info[String(e.job)] ? info[String(e.job)].clientId : '' }));

    const earned = {};
    const paid = {};
    const days = {};
    work.forEach((w) => { const k = String(w.casual); earned[k] = (earned[k] || 0) + (w.amount || 0); days[k] = (days[k] || 0) + (w.days || 0); });
    pays.forEach((p) => { const k = String(p.casual); paid[k] = (paid[k] || 0) + (p.amount || 0); });
    const casuals = casualsRaw.map((c) => { const k = String(c._id); return { id: k, name: c.name, earned: earned[k] || 0, paid: paid[k] || 0, balance: (earned[k] || 0) - (paid[k] || 0) }; });

    const data = {
      clients: Object.values(clients),
      jobs,
      payments: paymentRows,
      expenses,
      otherIncome: income.map((i) => ({ date: i.date, amount: i.amount })),
      visits,
      casuals,
      casualWork: work.map((w) => ({ casualId: String(w.casual), date: w.date, days: w.days || 0, amount: w.amount || 0 })),
      casualPays: pays.map((p) => ({ casualId: String(p.casual), date: p.date, amount: p.amount || 0 })),
    };
    res.json(answerQuestion(question, data, new Date()));
  } catch (err) {
    res.status(500).json({ message: 'Could not answer that', error: err.message });
  }
};