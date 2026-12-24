const mongoose = require('mongoose');
const Client = require('../models/Client');
const Site = require('../models/Site');
const Job = require('../models/Job');
const Attendance = require('../models/Attendance');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const MpesaTransaction = require('../models/MpesaTransaction');
const JobDocument = require('../models/JobDocument');
const Transport = require('../models/Transport');
const HistoricalRecord = require('../models/HistoricalRecord');
const Settings = require('../models/Settings');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');
const Casual = require('../models/Casual');
const CasualWork = require('../models/CasualWork');
const CasualPay = require('../models/CasualPay');
const { billedMaterials } = require('../utils/materials');
const { batchComputeFinancials } = require('./jobController');

// the keys of a backup file, in the order they are restored
const TABLES = [
  ['clients', 'Clients', Client],
  ['sites', 'Sites', Site],
  ['jobs', 'Jobs', Job],
  ['attendance', 'Visits', Attendance],
  ['payments', 'Payments', Payment],
  ['allocations', 'Payment allocations', PaymentAllocation],
  ['mpesa', 'M-PESA messages', MpesaTransaction],
  ['documents', 'Documents', JobDocument],
  ['transport', 'Transport', Transport],
  ['historical', 'Historical records', HistoricalRecord],
  ['expenses', 'Expenses', Expense],
  ['income', 'Other income', OtherIncome],
  ['casuals', 'Casuals', Casual],
  ['casualWork', 'Casual work', CasualWork],
  ['casualPay', 'Casual payments', CasualPay],
];
const isId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

// Turns the backup's records into documents owned by this account. Nothing is written here.
function prepare(data, owner) {
  const prepared = {};
  const problems = [];
  TABLES.forEach(([key, label, Model]) => {
    const list = Array.isArray(data[key]) ? data[key] : [];
    prepared[key] = { label, Model, docs: [], bad: 0 };
    list.forEach((raw, i) => {
      if (!raw || typeof raw !== 'object' || !isId(String(raw._id))) {
        prepared[key].bad += 1;
        if (problems.length < 15) problems.push(`${label} #${i + 1}: missing or invalid id`);
        return;
      }
      const doc = { ...raw, owner };
      delete doc.__v;
      const err = new Model(doc).validateSync();
      if (err) {
        prepared[key].bad += 1;
        if (problems.length < 15) problems.push(`${label} #${i + 1}: ${Object.values(err.errors).map((e) => e.message).slice(0, 2).join('; ')}`);
        return;
      }
      prepared[key].docs.push(doc);
    });
  });
  let settings = null;
  if (data.settings && typeof data.settings === 'object') {
    const s = { ...data.settings, owner };
    delete s.__v;
    delete s._id;
    const err = new Settings(s).validateSync();
    if (err) problems.push(`Settings: ${Object.values(err.errors).map((e) => e.message).slice(0, 2).join('; ')}`);
    else settings = s;
  }
  return { prepared, settings, problems };
}

// POST /api/backup/restore  { data, mode: 'merge' | 'replace', confirm }
//  merge   - adds only the records this account does not have yet (nothing is changed or removed)
//  replace - removes this account's records and puts the backup's records in their place
exports.restore = async (req, res) => {
  try {
    const owner = req.user.id;
    const { data, mode, confirm } = req.body || {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) return res.status(400).json({ message: 'This is not a Work Tracker backup.' });
    if (!Array.isArray(data.jobs) || !Array.isArray(data.clients)) return res.status(400).json({ message: 'This does not look like a Work Tracker backup (jobs or clients are missing).' });
    if (mode !== 'merge' && mode !== 'replace') return res.status(400).json({ message: 'Choose how to restore.' });
    if (mode === 'replace' && confirm !== 'RESTORE') return res.status(400).json({ message: 'Type RESTORE to confirm replacing your data.' });

    const { prepared, settings, problems } = prepare(data, owner);
    const total = TABLES.reduce((s, [k]) => s + prepared[k].docs.length, 0);

    if (mode === 'replace') {
      // everything is checked first, so a bad file can never leave you with half your data
      if (total === 0) return res.status(400).json({ message: 'The backup is empty, so replacing would delete everything. Nothing was changed.' });
      if (problems.length > 0) return res.status(400).json({ message: 'The backup has records that cannot be restored, so nothing was changed.', problems });
    }

    const results = [];
    for (const [key, label, Model] of TABLES) {
      const p = prepared[key];
      let inserted = 0;
      if (mode === 'replace') {
        await Model.deleteMany({ owner });
        if (p.docs.length) {
          try { await Model.insertMany(p.docs, { ordered: false }); } catch (e) { /* counted below */ }
        }
        inserted = await Model.countDocuments({ owner });
        results.push({ key, label, inFile: p.docs.length + p.bad, inserted: Math.min(inserted, p.docs.length), skipped: 0, failed: Math.max(0, p.docs.length - inserted) + p.bad });
      } else {
        const ids = p.docs.map((d) => d._id);
        const before = ids.length ? await Model.countDocuments({ owner, _id: { $in: ids } }) : 0;
        if (p.docs.length) {
          const have = new Set((await Model.find({ owner, _id: { $in: ids } }).select('_id').lean()).map((d) => String(d._id)));
          const fresh = p.docs.filter((d) => !have.has(String(d._id)));
          if (fresh.length) {
            try { await Model.insertMany(fresh, { ordered: false }); } catch (e) { /* counted below */ }
          }
        }
        const after = ids.length ? await Model.countDocuments({ owner, _id: { $in: ids } }) : 0;
        inserted = after - before;
        results.push({ key, label, inFile: p.docs.length + p.bad, inserted, skipped: before, failed: Math.max(0, p.docs.length - after) + p.bad });
      }
    }

    // the settings record (one per account)
    if (settings) {
      if (mode === 'replace') {
        await Settings.deleteMany({ owner });
        await Settings.create(settings);
      } else if (!(await Settings.findOne({ owner }).select('_id').lean())) {
        await Settings.create(settings);
      }
    }

    res.json({ mode, results, totalInserted: results.reduce((s, r) => s + r.inserted, 0), problems: mode === 'merge' ? problems : [] });
  } catch (err) {
    res.status(500).json({ message: 'The restore stopped part way. Run it again: records already restored are skipped.', error: err.message });
  }
};

// ---- the Excel export: readable tables (names, not ids) for an accountant ----
const kenyaDay = (d) => (d ? new Date(new Date(d).getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10) : '');
const siteText = (s) => {
  if (!s) return '';
  return s.siteType === 'Bank' ? [s.bankName, s.branch].filter(Boolean).join(' - ') : s.siteName || '';
};
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

const col = (key, label, type) => ({ key, label, type: type || 'text' });

exports.excelData = async (req, res) => {
  try {
    const owner = req.user.id;
    const [jobsRaw, paymentsRaw, allocs, expensesRaw, incomeRaw, clients, sitesRaw, casuals, work, pays] = await Promise.all([
      Job.find({ owner, deletedAt: null }).populate('client').populate('site').lean(),
      Payment.find({ owner }).populate('mpesaTransaction').sort({ receivedDate: 1 }).lean(),
      PaymentAllocation.find({ owner }).lean(),
      Expense.find({ owner }).sort({ date: 1 }).lean(),
      OtherIncome.find({ owner }).sort({ date: 1 }).lean(),
      Client.find({ owner }).sort({ name: 1 }).lean(),
      Site.find({ owner }).populate('client').lean(),
      Casual.find({ owner }).sort({ name: 1 }).lean(),
      CasualWork.find({ owner }).populate('site').sort({ date: 1 }).lean(),
      CasualPay.find({ owner }).populate('site').sort({ date: 1 }).lean(),
    ]);
    const fin = await batchComputeFinancials(jobsRaw, owner);
    const materials = await billedMaterials(owner, fin.map((j) => j._id));

    const jobInfo = {};
    fin.forEach((j) => { jobInfo[String(j._id)] = { client: j.client ? j.client.name : '', site: siteText(j.site), card: j.jobCardRef || '' }; });

    const jobRows = fin
      .map((j) => ({
        date: kenyaDay(j.firstVisit || j.createdAt), last: kenyaDay(j.lastVisit || j.createdAt), client: j.client ? j.client.name : '', site: siteText(j.site), card: j.jobCardRef || '',
        callouts: j.attendanceCount || 0, expected: round(j.expected), paid: round(j.paid), fares: round(j.fareReceived), balance: round(j.outstanding), status: j.paymentStatus, materials: round((materials[String(j._id)] || {}).balance || 0),
      }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const visitRows = [];
    fin.forEach((j) => (j.attendance || []).forEach((a) => visitRows.push({ date: kenyaDay(a.date), client: jobInfo[String(j._id)].client, site: jobInfo[String(j._id)].site, card: jobInfo[String(j._id)].card, shift: a.shift || '', rate: round(a.rate), fare: round(a.fare), notes: a.notes || '' })));
    visitRows.sort((a, b) => (a.date < b.date ? -1 : 1));

    const byPay = {};
    allocs.forEach((a) => { (byPay[String(a.payment)] = byPay[String(a.payment)] || []).push(a); });
    const paymentRows = paymentsRaw.map((p) => {
      const list = byPay[String(p._id)] || [];
      const allocated = list.reduce((s, a) => s + (a.amount || 0), 0);
      const appliedTo = [...new Set(list.map((a) => (jobInfo[String(a.job)] ? `${jobInfo[String(a.job)].client} - ${jobInfo[String(a.job)].site}` : '')).filter(Boolean))].join('; ');
      return { date: kenyaDay(p.receivedDate), method: p.method, amount: round(p.amount), code: (p.mpesaTransaction && p.mpesaTransaction.transactionCode) || p.reference || '', sender: (p.mpesaTransaction && p.mpesaTransaction.sender) || '', allocated: round(allocated), unallocated: round(p.amount - allocated), appliedTo, notes: p.notes || '' };
    });
    const payInfo = {};
    paymentsRaw.forEach((p) => { payInfo[String(p._id)] = { date: kenyaDay(p.receivedDate), code: (p.mpesaTransaction && p.mpesaTransaction.transactionCode) || p.reference || '' }; });
    const allocRows = allocs
      .filter((a) => jobInfo[String(a.job)] && payInfo[String(a.payment)])
      .map((a) => ({ date: payInfo[String(a.payment)].date, code: payInfo[String(a.payment)].code, client: jobInfo[String(a.job)].client, site: jobInfo[String(a.job)].site, card: jobInfo[String(a.job)].card, type: a.allocationType || 'Payment', amount: round(a.amount) }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const expenseRows = expensesRaw.map((e) => ({ date: kenyaDay(e.date), category: e.category || '', description: e.description || '', amount: round(e.amount), job: e.job && jobInfo[String(e.job)] ? `${jobInfo[String(e.job)].client} - ${jobInfo[String(e.job)].site}` : 'General', billed: e.billToClient ? 'Yes' : 'No', notes: e.notes || '' }));
    const incomeRows = incomeRaw.map((i) => ({ date: kenyaDay(i.date), source: i.source || '', description: i.description || '', amount: round(i.amount), reference: i.reference || '' }));

    const clientRows = clients.map((c) => ({ name: c.name, type: c.type || '', contact: c.contactPerson || '', phone: c.phone || '', email: c.email || '', defaultRate: round(c.defaultRate) }));
    const siteRows = sitesRaw.map((s) => ({ client: s.client ? s.client.name : '', site: siteText(s), town: s.town || '', county: s.county || '', lat: s.latitude == null ? '' : s.latitude, lng: s.longitude == null ? '' : s.longitude }));

    const casualName = {};
    casuals.forEach((c) => { casualName[String(c._id)] = c.name; });
    const earned = {};
    const paid = {};
    work.forEach((w) => { earned[String(w.casual)] = (earned[String(w.casual)] || 0) + (w.amount || 0); });
    pays.forEach((p) => { paid[String(p.casual)] = (paid[String(p.casual)] || 0) + (p.amount || 0); });
    const casualRows = casuals.map((c) => ({ name: c.name, phone: c.phone || '', rate: round(c.dailyRate), earned: round(earned[String(c._id)]), paid: round(paid[String(c._id)]), balance: round((earned[String(c._id)] || 0) - (paid[String(c._id)] || 0)), active: c.active === false ? 'No' : 'Yes' }));
    const casualWorkRows = work.map((w) => ({ date: kenyaDay(w.date), casual: casualName[String(w.casual)] || '', site: siteText(w.site), days: w.days || 0, rate: round(w.rate), amount: round(w.amount), description: w.description || '' }));
    const casualPayRows = pays.map((p) => ({ date: kenyaDay(p.date), casual: casualName[String(p.casual)] || '', method: p.method, reference: p.reference || '', amount: round(p.amount), site: siteText(p.site), notes: p.notes || '' }));

    const sum = (rows, k) => round(rows.reduce((s, r) => s + (Number(r[k]) || 0), 0));
    const summaryRows = [
      { item: 'Exported on', value: kenyaDay(new Date()) },
      { item: 'Clients', value: clients.length },
      { item: 'Jobs', value: jobRows.length },
      { item: 'Visits', value: visitRows.length },
      { item: 'Total expected from jobs (KES)', value: sum(jobRows, 'expected') },
      { item: 'Total paid on jobs (KES)', value: sum(jobRows, 'paid') },
      { item: 'Total still owed on jobs (KES)', value: sum(jobRows, 'balance') },
      { item: 'Payments received (KES)', value: sum(paymentRows, 'amount') },
      { item: 'Expenses (KES)', value: sum(expenseRows, 'amount') },
      { item: 'Other income (KES)', value: sum(incomeRows, 'amount') },
      { item: 'Casual labour earned (KES)', value: sum(casualRows, 'earned') },
      { item: 'Casual labour paid (KES)', value: sum(casualRows, 'paid') },
      { item: 'Owed to casuals (KES)', value: sum(casualRows.filter((c) => c.balance > 0), 'balance') },
    ];

    res.json({
      generatedAt: new Date().toISOString(),
      sheets: [
        { name: 'Summary', columns: [col('item', 'Item'), col('value', 'Value')], rows: summaryRows },
        { name: 'Jobs', columns: [col('date', 'First visit', 'date'), col('last', 'Last visit', 'date'), col('client', 'Client'), col('site', 'Site'), col('card', 'Job card'), col('callouts', 'Callouts', 'int'), col('expected', 'Expected', 'money'), col('paid', 'Paid', 'money'), col('fares', 'Fares received', 'money'), col('balance', 'Balance', 'money'), col('status', 'Status'), col('materials', 'Materials owed', 'money')], rows: jobRows },
        { name: 'Visits', columns: [col('date', 'Date', 'date'), col('client', 'Client'), col('site', 'Site'), col('card', 'Job card'), col('shift', 'Shift'), col('rate', 'Rate', 'money'), col('fare', 'Fare', 'money'), col('notes', 'Notes')], rows: visitRows },
        { name: 'Payments', columns: [col('date', 'Date received', 'date'), col('method', 'Method'), col('amount', 'Amount', 'money'), col('code', 'M-PESA code / ref'), col('sender', 'Sender'), col('allocated', 'Allocated', 'money'), col('unallocated', 'Not allocated', 'money'), col('appliedTo', 'Applied to'), col('notes', 'Notes')], rows: paymentRows },
        { name: 'Allocations', columns: [col('date', 'Payment date', 'date'), col('code', 'M-PESA code / ref'), col('client', 'Client'), col('site', 'Site'), col('card', 'Job card'), col('type', 'Type'), col('amount', 'Amount', 'money')], rows: allocRows },
        { name: 'Expenses', columns: [col('date', 'Date', 'date'), col('category', 'Category'), col('description', 'Description'), col('amount', 'Amount', 'money'), col('job', 'Job'), col('billed', 'Client pays back'), col('notes', 'Notes')], rows: expenseRows },
        { name: 'Other income', columns: [col('date', 'Date', 'date'), col('source', 'Source'), col('description', 'Description'), col('amount', 'Amount', 'money'), col('reference', 'Reference')], rows: incomeRows },
        { name: 'Clients', columns: [col('name', 'Name'), col('type', 'Type'), col('contact', 'Contact person'), col('phone', 'Phone'), col('email', 'Email'), col('defaultRate', 'Default rate', 'money')], rows: clientRows },
        { name: 'Sites', columns: [col('client', 'Client'), col('site', 'Site'), col('town', 'Town'), col('county', 'County'), col('lat', 'Latitude'), col('lng', 'Longitude')], rows: siteRows },
        { name: 'Casuals', columns: [col('name', 'Name'), col('phone', 'Phone'), col('rate', 'Pay per day', 'money'), col('earned', 'Earned', 'money'), col('paid', 'Paid', 'money'), col('balance', 'You owe', 'money'), col('active', 'Active')], rows: casualRows },
        { name: 'Casual work', columns: [col('date', 'Date', 'date'), col('casual', 'Casual'), col('site', 'Site'), col('days', 'Days', 'num'), col('rate', 'Rate', 'money'), col('amount', 'Amount', 'money'), col('description', 'Work done')], rows: casualWorkRows },
        { name: 'Casual payments', columns: [col('date', 'Date', 'date'), col('casual', 'Casual'), col('method', 'Method'), col('reference', 'Reference'), col('amount', 'Amount', 'money'), col('site', 'For site'), col('notes', 'Notes')], rows: casualPayRows },
      ],
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to prepare the Excel export', error: err.message });
  }
};