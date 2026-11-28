const Client = require('../models/Client');
const Site = require('../models/Site');
const Job = require('../models/Job');
const MpesaTransaction = require('../models/MpesaTransaction');
const Payment = require('../models/Payment');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// one box that finds a client, site, job, M-PESA code, payment, expense, other income, or an exact amount
exports.search = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const empty = { clients: [], sites: [], jobs: [], mpesa: [], expenses: [], income: [], payments: [] };
    if (!q) return res.json(empty);

    const regex = new RegExp(escapeRegex(q), 'i');
    const owner = { owner: req.user.id };
    // "4,500", "KES 4500" and "4500" all mean the amount 4500
    const numeric = q.replace(/^kes\s*/i, '').replace(/[,\s]/g, '');
    const amount = /^\d+(\.\d+)?$/.test(numeric) ? Number(numeric) : null;
    const withAmount = (conditions) => (amount === null ? conditions : [...conditions, { amount }]);

    const clients = await Client.find({ ...owner, $or: [{ name: regex }, { contactPerson: regex }, { phone: regex }, { email: regex }] }).limit(10);

    const sites = await Site.find({
      ...owner,
      $or: [{ bankName: regex }, { branch: regex }, { siteName: regex }, { town: regex }, { county: regex }, { location: regex }],
    })
      .populate('client')
      .limit(15);

    const jobs = await Job.find({ ...owner, deletedAt: null, $or: [{ jobCardRef: regex }, { jobType: regex }, { description: regex }, { notes: regex }] })
      .populate('client')
      .populate('site')
      .limit(15);

    const mpesa = await MpesaTransaction.find({ ...owner, $or: withAmount([{ transactionCode: regex }, { sender: regex }, { originalMessage: regex }]) }).limit(10);
    const payments = await Payment.find({ ...owner, $or: withAmount([{ reference: regex }, { notes: regex }]) }).sort({ receivedDate: -1 }).limit(10);
    const expenses = await Expense.find({ ...owner, $or: withAmount([{ description: regex }, { category: regex }, { notes: regex }]) }).sort({ date: -1 }).limit(10);
    const income = await OtherIncome.find({ ...owner, $or: withAmount([{ description: regex }, { source: regex }, { reference: regex }, { notes: regex }]) }).sort({ date: -1 }).limit(10);

    // If the query matches a client name, also pull all sites/jobs under that client
    const matchingClientIds = clients.map((c) => c._id);
    let relatedSites = [];
    let relatedJobs = [];
    if (matchingClientIds.length) {
      relatedSites = await Site.find({ owner: req.user.id, client: { $in: matchingClientIds } }).populate('client').limit(25);
      relatedJobs = await Job.find({ owner: req.user.id, client: { $in: matchingClientIds }, deletedAt: null }).populate('client').populate('site').limit(25);
    }

    const dedupe = (arr) => Array.from(new Map(arr.map((i) => [String(i._id), i])).values());

    res.json({ clients, sites: dedupe([...sites, ...relatedSites]), jobs: dedupe([...jobs, ...relatedJobs]), mpesa, payments, expenses, income });
  } catch (err) {
    res.status(500).json({ message: 'Search failed', error: err.message });
  }
};