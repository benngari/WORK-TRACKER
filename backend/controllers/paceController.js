const Job = require('../models/Job');
const Site = require('../models/Site');
const Attendance = require('../models/Attendance');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const OtherIncome = require('../models/OtherIncome');

// Kenya is UTC+3
const dayKey = (d) => new Date(new Date(d).getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const siteText = (site) => {
  if (!site) return '';
  return site.siteType === 'Bank' ? [site.bankName, site.branch].filter(Boolean).join(' - ') : site.siteName || '';
};

// Money earned (job payments + other income) day by day: this month so far beside last month.
exports.pace = async (req, res) => {
  try {
    const owner = req.user.id;
    const today = dayKey(Date.now());
    const [y, m] = today.split('-').map(Number);
    const day = Number(today.slice(8));
    const thisKey = today.slice(0, 7);
    const lastKey = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    const daysLast = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
    const daysNow = new Date(Date.UTC(y, m, 0)).getUTCDate();

    const [jobs, payments, allocs, income] = await Promise.all([
      Job.find({ owner, deletedAt: null }).select('_id').lean(),
      Payment.find({ owner }).select('receivedDate').lean(),
      PaymentAllocation.find({ owner }).select('payment job amount allocationType').lean(),
      OtherIncome.find({ owner }).select('date amount').lean(),
    ]);
    const live = new Set(jobs.map((j) => String(j._id)));
    const payDay = {};
    payments.forEach((p) => { if (p.receivedDate) payDay[String(p._id)] = dayKey(p.receivedDate); });

    const now = new Array(daysNow + 1).fill(0);
    const before = new Array(daysLast + 1).fill(0);
    const put = (key, amount) => {
      if (!key) return;
      const d = Number(key.slice(8));
      if (key.startsWith(thisKey)) now[d] += amount;
      else if (key.startsWith(lastKey)) before[d] += amount;
    };
    allocs.forEach((a) => {
      if (!live.has(String(a.job))) return;
      if (a.allocationType === 'Fare' || a.allocationType === 'Expense') return;
      put(payDay[String(a.payment)], a.amount);
    });
    income.forEach((i) => { if (i.date) put(dayKey(i.date), i.amount); });

    const points = [];
    let runNow = 0;
    let runBefore = 0;
    const span = Math.max(daysNow, daysLast);
    for (let d = 1; d <= span; d += 1) {
      runNow += now[d] || 0;
      runBefore += before[d] || 0;
      points.push({ day: d, now: d <= day ? round(runNow) : null, before: d <= daysLast ? round(runBefore) : null });
    }
    const nowTotal = round(now.slice(1, day + 1).reduce((s, x) => s + x, 0));
    const beforeSameDay = round(before.slice(1, Math.min(day, daysLast) + 1).reduce((s, x) => s + x, 0));
    const beforeTotal = round(before.reduce((s, x) => s + x, 0));
    res.json({ thisMonth: thisKey, lastMonth: lastKey, day, points, nowTotal, beforeSameDay, beforeTotal, diff: round(nowTotal - beforeSameDay) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the pace view', error: err.message });
  }
};

// The sites you visited on one day (default today), with map positions, for planning the order of the trip.
exports.route = async (req, res) => {
  try {
    const owner = req.user.id;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : dayKey(Date.now());
    const start = new Date(`${date}T00:00:00+03:00`);
    const range = { $gte: start, $lt: new Date(start.getTime() + 86400000) };
    const rows = await Attendance.find({ owner, date: range })
      .populate({ path: 'job', select: 'deletedAt client site', populate: [{ path: 'client', select: 'name' }, { path: 'site' }] })
      .populate({ path: 'sites', model: Site })
      .lean();

    const seen = {};
    const stops = [];
    const missing = [];
    rows.forEach((a) => {
      if (!a.job || a.job.deletedAt) return;
      const list = a.sites && a.sites.length ? a.sites : a.job.site ? [a.job.site] : [];
      list.forEach((s) => {
        if (!s || seen[String(s._id)]) return;
        seen[String(s._id)] = true;
        const item = { id: String(s._id), name: siteText(s) || 'Site', client: (a.job.client && a.job.client.name) || '', town: s.town || '' };
        if (typeof s.latitude === 'number' && typeof s.longitude === 'number') stops.push({ ...item, lat: s.latitude, lng: s.longitude });
        else missing.push(item);
      });
    });
    res.json({ date, stops, missing });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the route', error: err.message });
  }
};