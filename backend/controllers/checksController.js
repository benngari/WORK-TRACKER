const Job = require('../models/Job');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const Expense = require('../models/Expense');
const Client = require('../models/Client');
const Settings = require('../models/Settings');
const { batchComputeFinancials } = require('./jobController');

const DAY = 86400000;
const day = (d) => new Date(new Date(d).getTime() + 3 * 3600000).toISOString().slice(0, 10); // Kenya day
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
const kes = (n) => `KES ${Number(n || 0).toLocaleString('en-US')}`;
const STOP = new Set(['ltd', 'limited', 'company', 'the', 'and', 'bank', 'kenya', 'sacco', 'enterprises', 'services', 'mpesa']);
const tokens = (s) => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
const overlaps = (a, b) => a.some((w) => b.includes(w));
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const siteOf = (site) => (site ? (site.siteType === 'Bank' ? [site.bankName, site.branch].filter(Boolean).join(' - ') : site.siteName) : '');
const jobName = (j) => [j.client && j.client.name, siteOf(j.site)].filter(Boolean).join(' - ') || j.jobCardRef || 'a job';
const inFuture = (d) => d && new Date(d).getTime() > Date.now() + 36 * 3600000;

// Looks through your records for likely mistakes: duplicates, odd dates, and money that may be on the wrong job.
// It only points things out - nothing is changed. Items you mark "this is fine" are remembered and hidden.
exports.list = async (req, res) => {
  try {
    const owner = req.user.id;
    const [liveJobs, trashedJobs, payments, allocs, expenses, clients, settings] = await Promise.all([
      Job.find({ owner, deletedAt: null }).populate('client').populate('site').lean(),
      Job.find({ owner, deletedAt: { $ne: null } }).populate('client', 'name').populate('site', 'siteType siteName bankName branch').lean(),
      Payment.find({ owner }).populate('mpesaTransaction', 'sender transactionCode').lean(),
      PaymentAllocation.find({ owner }).lean(),
      Expense.find({ owner }).lean(),
      Client.find({ owner }).select('name contactPerson').lean(),
      Settings.findOne({ owner }).select('dismissedChecks').lean(),
    ]);
    const fin = await batchComputeFinancials(liveJobs, owner);
    const liveById = {};
    fin.forEach((j) => { liveById[String(j._id)] = j; });
    const trashedById = {};
    trashedJobs.forEach((j) => { trashedById[String(j._id)] = j; });
    const paymentById = {};
    payments.forEach((p) => { paymentById[String(p._id)] = p; });

    const dismissed = new Set((settings && settings.dismissedChecks) || []);
    const items = [];
    const add = (key, type, severity, title, detail, links) => {
      if (!dismissed.has(key)) items.push({ key, type, severity, title, detail, links: links || [] });
    };
    const jobLink = (id) => ({ label: 'Open job', to: `/jobs/${id}` });
    const groupBy = (list, keyOf) => {
      const groups = {};
      list.forEach((x) => { const k = keyOf(x); if (k !== null) (groups[k] = groups[k] || []).push(x); });
      return Object.entries(groups).filter(([, g]) => g.length > 1);
    };

    // visits
    fin.forEach((j) => {
      groupBy(j.attendance || [], (a) => `${day(a.date)}|${a.shift || 'Day'}|${(a.sites || []).map(String).sort().join(',')}`).forEach(([k, list]) => {
        add(`dupvisit:${j._id}:${k}`, 'Duplicate visit', 'warning', `${list.length} visits on the same day`,
          `${jobName(j)}: ${list.length} ${list[0].shift || 'Day'}-shift visits are recorded on ${fmt(list[0].date)}. If you only went once, delete the extra one.`, [jobLink(j._id)]);
      });
      (j.attendance || []).forEach((a) => {
        if (!(a.rate > 0)) add(`zerorate:${a._id}`, 'Visit with no rate', 'warning', 'A visit has no rate', `${jobName(j)}: the visit on ${fmt(a.date)} has a rate of 0, so it adds nothing to what is owed.`, [jobLink(j._id)]);
        if (inFuture(a.date)) add(`future:visit:${a._id}`, 'Date in the future', 'warning', 'A visit is dated in the future', `${jobName(j)}: a visit is dated ${fmt(a.date)}. Check the date.`, [jobLink(j._id)]);
      });
      const faresSpent = (j.attendance || []).reduce((s, a) => s + (a.fare || 0), 0);
      if ((j.fareReceived || 0) > faresSpent) {
        add(`fares:${j._id}`, 'Fares', 'warning', 'More fare money than fares spent', `${jobName(j)}: ${kes(j.fareReceived)} was received for fares, but only ${kes(faresSpent)} of fares is recorded.`, [jobLink(j._id)]);
      }
      if (j.paymentStatus === 'Overpaid') {
        add(`overpaid:${j._id}`, 'Overpaid job', 'warning', 'A job is paid more than is due', `${jobName(j)} has ${kes(j.paid)} paid but only ${kes(j.expected)} due. Part of a payment may belong to another job.`, [jobLink(j._id)]);
      }
    });

    // expenses
    groupBy(expenses, (e) => `${e.job || 'none'}|${e.amount}|${day(e.date)}|${norm(e.description || e.category)}`).forEach(([, list]) => {
      const e = list[0];
      const job = e.job && liveById[String(e.job)];
      add(`dupexp:${list.map((x) => x._id).sort().join('-')}`, 'Duplicate expense', 'warning', `An expense was entered ${list.length} times`,
        `${kes(e.amount)} for "${e.description || e.category}" on ${fmt(e.date)}${job ? ` (${jobName(job)})` : ''} appears ${list.length} times. Delete the extra if you only paid once.`,
        job ? [jobLink(job._id)] : [{ label: 'Open expenses', to: '/expenses' }]);
    });
    expenses.forEach((e) => {
      if (inFuture(e.date)) add(`future:expense:${e._id}`, 'Date in the future', 'warning', 'An expense is dated in the future', `${kes(e.amount)} for "${e.description || e.category}" is dated ${fmt(e.date)}.`, [{ label: 'Open expenses', to: '/expenses' }]);
    });

    // payments
    groupBy(payments, (p) => {
      const ref = norm(p.reference || (p.mpesaTransaction && p.mpesaTransaction.transactionCode));
      return ref ? ref : null;
    }).forEach(([ref, list]) => {
      add(`dupref:${ref}`, 'Duplicate payment', 'warning', 'The same payment reference appears twice', `${list.length} payments share the reference ${ref.toUpperCase()} (${list.map((p) => kes(p.amount)).join(', ')}). It may have been recorded twice.`, [{ label: 'Open payments', to: '/ledger' }]);
    });
    payments.forEach((p) => {
      if (inFuture(p.receivedDate)) add(`future:payment:${p._id}`, 'Date in the future', 'warning', 'A payment is dated in the future', `${kes(p.amount)} is dated ${fmt(p.receivedDate)}.`, [{ label: 'Open payments', to: '/ledger' }]);
    });

    // allocations
    groupBy(allocs, (a) => `${a.payment}|${a.job}|${a.allocationType || 'Payment'}|${a.expense || ''}|${a.amount}`).forEach(([, list]) => {
      const a = list[0];
      const job = liveById[String(a.job)];
      add(`dupalloc:${list.map((x) => x._id).sort().join('-')}`, 'Duplicate allocation', 'warning', 'The same money was allocated twice',
        `${list.length} identical allocations of ${kes(a.amount)} from one payment${job ? ` to ${jobName(job)}` : ''}.`, job ? [jobLink(job._id)] : []);
    });
    allocs.forEach((a) => {
      const pay = paymentById[String(a.payment)];
      const job = liveById[String(a.job)];
      if (!job) {
        const gone = trashedById[String(a.job)];
        add(`deadjob:${a._id}`, 'Deleted job', 'warning', 'Money is on a deleted job',
          `${kes(a.amount)}${pay ? ` from the payment of ${fmt(pay.receivedDate)}` : ''} is allocated to ${gone ? `a deleted job (${jobName(gone)})` : 'a job that no longer exists'}. Restore the job or move the money.`, [{ label: 'Open trash', to: '/trash' }]);
        return;
      }
      // the sender's name matches a different client than the one this money was put on
      if ((a.allocationType || 'Payment') !== 'Payment' || !pay || !pay.mpesaTransaction || !pay.mpesaTransaction.sender) return;
      const sender = tokens(pay.mpesaTransaction.sender);
      if (!sender.length) return;
      const own = tokens(`${(job.client && job.client.name) || ''} ${(job.client && job.client.contactPerson) || ''}`);
      if (overlaps(sender, own)) return;
      const others = clients.filter((c) => String(c._id) !== String(job.client && job.client._id) && overlaps(sender, tokens(`${c.name} ${c.contactPerson || ''}`)));
      if (others.length === 1) {
        add(`wrongjob:${a._id}`, 'Maybe the wrong job', 'warning', 'Payment may be on the wrong job',
          `${kes(a.amount)} from "${pay.mpesaTransaction.sender}" was put on a job for ${(job.client && job.client.name) || 'a client'}, but the sender's name looks like ${others[0].name}. Check it went to the right job.`, [jobLink(job._id)]);
      }
    });

    // money received but not given to any job, for over a week
    const allocatedBy = {};
    allocs.forEach((a) => { allocatedBy[String(a.payment)] = (allocatedBy[String(a.payment)] || 0) + a.amount; });
    payments.forEach((p) => {
      const left = p.amount - (allocatedBy[String(p._id)] || 0);
      if (left > 0 && p.receivedDate && Date.now() - new Date(p.receivedDate).getTime() > 7 * DAY) {
        add(`unalloc:${p._id}`, 'Unallocated money', 'info', 'Money not given to any job', `${kes(left)} of the payment received on ${fmt(p.receivedDate)} is not allocated to a job.`, [{ label: 'Open M-PESA payments', to: '/mpesa' }]);
      }
    });

    items.sort((a, b) => (a.severity === b.severity ? a.title.localeCompare(b.title) : a.severity === 'warning' ? -1 : 1));
    res.json({ count: items.length, dismissed: dismissed.size, items });
  } catch (err) {
    res.status(500).json({ message: 'Failed to run the checks', error: err.message });
  }
};

// "This is fine" - remember the item so it stops showing
exports.dismiss = async (req, res) => {
  try {
    const key = String((req.body && req.body.key) || '').slice(0, 400);
    if (!key) return res.status(400).json({ message: 'Nothing to dismiss' });
    await Settings.updateOne({ owner: req.user.id }, { $addToSet: { dismissedChecks: key } }, { upsert: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to save', error: err.message });
  }
};

exports.reset = async (req, res) => {
  try {
    await Settings.updateOne({ owner: req.user.id }, { $set: { dismissedChecks: [] } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: 'Failed to reset', error: err.message });
  }
};