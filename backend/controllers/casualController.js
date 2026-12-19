const Casual = require('../models/Casual');
const CasualWork = require('../models/CasualWork');
const CasualPay = require('../models/CasualPay');
const Site = require('../models/Site');

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
const SITE_FIELDS = 'siteType siteName bankName branch town client';

// a date typed as YYYY-MM-DD means that day in Kenya (UTC+3)
const parseDate = (v) => {
  if (!v) return null;
  const s = String(v);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00+03:00`) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dayStart = (s) => new Date(`${s}T00:00:00+03:00`);
const dayEnd = (s) => new Date(`${s}T23:59:59.999+03:00`);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

const ownCasual = (id, owner) => Casual.findOne({ _id: id, owner });
const ownSite = async (id, owner) => (id ? Site.findOne({ _id: id, owner }).select('_id') : null);

// ---- the casuals themselves ----

// every casual with what they earned, what you paid and what you still owe
exports.list = async (req, res) => {
  try {
    const owner = req.user.id;
    const [casuals, work, pays] = await Promise.all([
      Casual.find({ owner }).sort({ name: 1 }).lean(),
      CasualWork.find({ owner }).select('casual amount days date site').lean(),
      CasualPay.find({ owner }).select('casual amount').lean(),
    ]);
    const earned = {};
    const days = {};
    const last = {};
    const sites = {};
    work.forEach((w) => {
      const k = String(w.casual);
      earned[k] = (earned[k] || 0) + (w.amount || 0);
      days[k] = (days[k] || 0) + (w.days || 0);
      if (!last[k] || new Date(w.date) > new Date(last[k])) last[k] = w.date;
      if (w.site) (sites[k] = sites[k] || new Set()).add(String(w.site));
    });
    const paid = {};
    pays.forEach((p) => { paid[String(p.casual)] = (paid[String(p.casual)] || 0) + (p.amount || 0); });
    res.json(
      casuals.map((c) => {
        const k = String(c._id);
        return {
          ...c,
          earned: round(earned[k]),
          paid: round(paid[k]),
          balance: round((earned[k] || 0) - (paid[k] || 0)),
          daysWorked: round(days[k]),
          sitesWorked: sites[k] ? sites[k].size : 0,
          lastWorked: last[k] || null,
        };
      })
    );
  } catch (err) {
    res.status(500).json({ message: 'Failed to load the casuals', error: err.message });
  }
};

exports.create = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Enter the casual\'s name' });
    const rate = req.body.dailyRate === undefined || req.body.dailyRate === '' ? 0 : Number(req.body.dailyRate);
    if (!Number.isFinite(rate) || rate < 0) return res.status(400).json({ message: 'The daily rate must be a number' });
    const item = await Casual.create({
      owner: req.user.id,
      name,
      phone: String(req.body.phone || '').trim(),
      dailyRate: rate,
      notes: String(req.body.notes || '').trim(),
      active: req.body.active === false ? false : true,
    });
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to add the casual', error: err.message });
  }
};

exports.update = async (req, res) => {
  try {
    const patch = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ message: 'The name cannot be empty' });
      patch.name = name;
    }
    if (req.body.phone !== undefined) patch.phone = String(req.body.phone).trim();
    if (req.body.notes !== undefined) patch.notes = String(req.body.notes).trim();
    if (req.body.active !== undefined) patch.active = !!req.body.active;
    if (req.body.dailyRate !== undefined) {
      const rate = Number(req.body.dailyRate);
      if (!Number.isFinite(rate) || rate < 0) return res.status(400).json({ message: 'The daily rate must be a number' });
      patch.dailyRate = rate;
    }
    const item = await Casual.findOneAndUpdate({ _id: req.params.id, owner: req.user.id }, patch, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ message: 'Casual not found' });
    res.json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to update the casual', error: err.message });
  }
};

// a casual who has records is marked inactive instead, so no history is lost
exports.remove = async (req, res) => {
  try {
    const owner = req.user.id;
    const casual = await ownCasual(req.params.id, owner);
    if (!casual) return res.status(404).json({ message: 'Casual not found' });
    const [w, p] = await Promise.all([CasualWork.countDocuments({ owner, casual: casual._id }), CasualPay.countDocuments({ owner, casual: casual._id })]);
    if (w + p > 0) return res.status(400).json({ message: 'This casual has work or payment records. Mark them inactive instead, so the history stays.' });
    await casual.deleteOne();
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete the casual', error: err.message });
  }
};

// one casual: their work, their payments, the balance and a per-site breakdown
exports.getOne = async (req, res) => {
  try {
    const owner = req.user.id;
    const casual = await ownCasual(req.params.id, owner).lean();
    if (!casual) return res.status(404).json({ message: 'Casual not found' });
    const [work, payments] = await Promise.all([
      CasualWork.find({ owner, casual: casual._id }).populate('site', SITE_FIELDS).populate('job', 'jobCardRef').sort({ date: -1 }).lean(),
      CasualPay.find({ owner, casual: casual._id }).populate('site', SITE_FIELDS).sort({ date: -1 }).lean(),
    ]);
    const earned = work.reduce((s, w) => s + (w.amount || 0), 0);
    const paid = payments.reduce((s, p) => s + (p.amount || 0), 0);
    const map = {};
    work.forEach((w) => {
      const key = w.site ? String(w.site._id) : 'none';
      if (!map[key]) map[key] = { site: w.site || null, days: 0, amount: 0 };
      map[key].days += w.days || 0;
      map[key].amount += w.amount || 0;
    });
    const bySite = Object.values(map).map((x) => ({ ...x, days: round(x.days), amount: round(x.amount) })).sort((a, b) => b.amount - a.amount);
    res.json({ casual, work, payments, bySite, totals: { earned: round(earned), paid: round(paid), balance: round(earned - paid), days: round(work.reduce((s, w) => s + (w.days || 0), 0)) } });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load the casual', error: err.message });
  }
};

// ---- labour cost by site, for a period ----
exports.report = async (req, res) => {
  try {
    const owner = req.user.id;
    const range = {};
    if (isDay(req.query.from)) range.$gte = dayStart(req.query.from);
    if (isDay(req.query.to)) range.$lte = dayEnd(req.query.to);
    const query = { owner };
    if (range.$gte || range.$lte) query.date = range;
    const [work, casuals] = await Promise.all([
      CasualWork.find(query).populate('site', SITE_FIELDS).lean(),
      Casual.find({ owner }).select('name').lean(),
    ]);
    const names = {};
    casuals.forEach((c) => { names[String(c._id)] = c.name; });
    const sites = {};
    work.forEach((w) => {
      const key = w.site ? String(w.site._id) : 'none';
      if (!sites[key]) sites[key] = { site: w.site || null, days: 0, cost: 0, workers: {} };
      const s = sites[key];
      s.days += w.days || 0;
      s.cost += w.amount || 0;
      const wid = String(w.casual);
      if (!s.workers[wid]) s.workers[wid] = { casual: wid, name: names[wid] || 'Removed casual', days: 0, amount: 0 };
      s.workers[wid].days += w.days || 0;
      s.workers[wid].amount += w.amount || 0;
    });
    const rows = Object.values(sites)
      .map((s) => ({
        site: s.site,
        days: round(s.days),
        cost: round(s.cost),
        workers: Object.values(s.workers).map((x) => ({ ...x, days: round(x.days), amount: round(x.amount) })).sort((a, b) => b.amount - a.amount),
      }))
      .sort((a, b) => b.cost - a.cost);
    res.json({ rows, totals: { days: round(rows.reduce((s, r) => s + r.days, 0)), cost: round(rows.reduce((s, r) => s + r.cost, 0)) } });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the report', error: err.message });
  }
};

// ---- work entries ----
const readWork = async (body, owner, existing) => {
  const casualId = body.casual || (existing && existing.casual);
  const casual = await ownCasual(casualId, owner);
  if (!casual) return { error: 'Choose the casual' };
  const date = parseDate(body.date !== undefined ? body.date : existing && existing.date);
  if (!date) return { error: 'Enter the date' };
  const days = body.days === undefined || body.days === '' ? (existing ? existing.days : 1) : Number(body.days);
  if (!Number.isFinite(days) || days < 0) return { error: 'The days must be a number' };
  let rate = body.rate === undefined || body.rate === '' ? (existing ? existing.rate : casual.dailyRate || 0) : Number(body.rate);
  if (!Number.isFinite(rate) || rate < 0) return { error: 'The rate must be a number' };
  let amount = num(body.amount);
  if (!Number.isFinite(amount)) {
    // editing only the note or the site keeps a fixed amount; changing days or rate works the amount out again
    const untouched = existing && (body.days === undefined || body.days === '') && (body.rate === undefined || body.rate === '');
    amount = untouched ? existing.amount : round(days * rate);
  }
  if (amount < 0) return { error: 'The amount cannot be negative' };
  let site = body.site !== undefined ? body.site || null : existing ? existing.site : null;
  if (site && !(await ownSite(site, owner))) return { error: 'That site was not found' };
  return {
    value: {
      casual: casual._id,
      site: site || null,
      job: body.job !== undefined ? body.job || null : existing ? existing.job : null,
      date,
      days,
      rate,
      amount: round(amount),
      description: body.description !== undefined ? String(body.description || '').trim() : existing ? existing.description : '',
    },
  };
};

exports.addWork = async (req, res) => {
  try {
    const r = await readWork(req.body || {}, req.user.id);
    if (r.error) return res.status(400).json({ message: r.error });
    const item = await CasualWork.create({ owner: req.user.id, ...r.value });
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to save the work', error: err.message });
  }
};

exports.updateWork = async (req, res) => {
  try {
    const existing = await CasualWork.findOne({ _id: req.params.id, owner: req.user.id }).lean();
    if (!existing) return res.status(404).json({ message: 'Work entry not found' });
    const r = await readWork({ ...req.body, casual: existing.casual }, req.user.id, existing);
    if (r.error) return res.status(400).json({ message: r.error });
    const item = await CasualWork.findOneAndUpdate({ _id: existing._id, owner: req.user.id }, r.value, { new: true });
    res.json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to update the work', error: err.message });
  }
};

exports.removeWork = async (req, res) => {
  try {
    const item = await CasualWork.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!item) return res.status(404).json({ message: 'Work entry not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete the work', error: err.message });
  }
};

// ---- payments to casuals ----
const readPay = async (body, owner, existing) => {
  const casual = await ownCasual(body.casual || (existing && existing.casual), owner);
  if (!casual) return { error: 'Choose the casual' };
  const date = parseDate(body.date !== undefined ? body.date : existing && existing.date);
  if (!date) return { error: 'Enter the date' };
  const amount = body.amount !== undefined ? Number(body.amount) : existing ? existing.amount : NaN;
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Enter the amount you paid' };
  const methods = ['Cash', 'M-PESA', 'Bank Transfer', 'Other'];
  const method = body.method !== undefined ? body.method : existing ? existing.method : 'Cash';
  if (!methods.includes(method)) return { error: 'Choose how you paid' };
  const site = body.site !== undefined ? body.site || null : existing ? existing.site : null;
  if (site && !(await ownSite(site, owner))) return { error: 'That site was not found' };
  const reference = (body.reference !== undefined ? String(body.reference || '').trim() : existing ? existing.reference || '' : '').toUpperCase();
  if (reference) {
    const query = { owner, reference };
    if (existing) query._id = { $ne: existing._id };
    const dup = await CasualPay.findOne(query).select('_id').lean();
    if (dup) return { error: 'This M-PESA code is already recorded for a payment. Check that you have not entered it twice.' };
  }
  return {
    value: {
      casual: casual._id,
      date,
      amount: round(amount),
      method,
      reference,
      site: site || null,
      notes: body.notes !== undefined ? String(body.notes || '').trim() : existing ? existing.notes : '',
    },
  };
};

exports.addPay = async (req, res) => {
  try {
    const r = await readPay(req.body || {}, req.user.id);
    if (r.error) return res.status(400).json({ message: r.error });
    const item = await CasualPay.create({ owner: req.user.id, ...r.value });
    res.status(201).json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to save the payment', error: err.message });
  }
};

exports.updatePay = async (req, res) => {
  try {
    const existing = await CasualPay.findOne({ _id: req.params.id, owner: req.user.id }).lean();
    if (!existing) return res.status(404).json({ message: 'Payment not found' });
    const r = await readPay({ ...req.body, casual: existing.casual }, req.user.id, existing);
    if (r.error) return res.status(400).json({ message: r.error });
    const item = await CasualPay.findOneAndUpdate({ _id: existing._id, owner: req.user.id }, r.value, { new: true });
    res.json(item);
  } catch (err) {
    res.status(400).json({ message: 'Failed to update the payment', error: err.message });
  }
};

exports.removePay = async (req, res) => {
  try {
    const item = await CasualPay.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!item) return res.status(404).json({ message: 'Payment not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete the payment', error: err.message });
  }
};