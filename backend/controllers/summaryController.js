const crypto = require('crypto');
const Job = require('../models/Job');
const Settings = require('../models/Settings');
const User = require('../models/User');
const { computeMonths, monthKey } = require('./profitController');
const { batchComputeFinancials } = require('./jobController');
const { sendMonthlySummaryEmail } = require('../utils/email');

const kes = (n) => `KES ${Number(n || 0).toLocaleString('en-US')}`;
const monthName = (key) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shiftMonth = (key, by) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const lastMonthKey = () => shiftMonth(monthKey(Date.now()), -1);
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The summary for one month: what you earned, spent and kept, set beside the month before, plus what is still unpaid.
async function buildSummary(owner, month) {
  const current = monthKey(Date.now());
  const back = (Number(current.slice(0, 4)) * 12 + Number(current.slice(5))) - (Number(month.slice(0, 4)) * 12 + Number(month.slice(5)));
  const rows = await computeMonths(owner, Math.min(Math.max(back + 2, 2), 60));
  const row = rows.find((r) => r.month === month) || { jobIncome: 0, otherIncome: 0, expensesRefunded: 0, expenses: 0, faresSpent: 0, faresReimbursed: 0, netFares: 0, kept: 0, visits: 0 };
  const prev = rows.find((r) => r.month === shiftMonth(month, -1));

  const jobs = await Job.find({ owner, deletedAt: null }).populate('client', 'name').lean();
  const fin = await batchComputeFinancials(jobs, owner);
  const owing = fin.filter((j) => (j.outstanding || 0) > 0);
  const unpaid = owing.reduce((s, j) => s + j.outstanding, 0);
  const pastDue = owing.filter((j) => j.paymentDueDate && new Date(j.paymentDueDate) < new Date()).length;
  const settings = await Settings.findOne({ owner }).select('monthlyTarget').lean();
  const target = (settings && settings.monthlyTarget) || 0;

  const lines = [`Work Tracker - ${monthName(month)}`, ''];
  let change = '';
  if (prev && (prev.kept || prev.visits)) {
    const diff = row.kept - prev.kept;
    change = diff === 0 ? ' (same as the month before)' : ` (${diff > 0 ? 'up' : 'down'} ${kes(Math.abs(diff))} on ${monthName(prev.month).split(' ')[0]})`;
  }
  lines.push(`You kept: ${kes(row.kept)}${change}`);
  lines.push(`Job payments received: ${kes(row.jobIncome)}`);
  lines.push(`Other income: ${kes(row.otherIncome)}`);
  if (row.expensesRefunded > 0) lines.push(`Expenses refunded to you: ${kes(row.expensesRefunded)}`);
  lines.push(`Expenses: ${kes(row.expenses)}`);
  lines.push(`Fares spent: ${kes(row.faresSpent)}${row.faresReimbursed > 0 ? ` (reimbursed ${kes(row.faresReimbursed)})` : ''}`);
  lines.push(`Visits: ${row.visits}`);
  if (target > 0) lines.push(`Goal ${kes(target)}: ${Math.round(((row.jobIncome + row.otherIncome) / target) * 100)}% reached`);
  lines.push('');
  lines.push(unpaid > 0 ? `Still unpaid right now: ${kes(unpaid)} across ${owing.length} job(s)${pastDue ? `, ${pastDue} past the due date` : ''}` : 'Nothing is unpaid right now.');

  const text = lines.join('\n');
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px">${lines
    .map((l, i) => (i === 0 ? `<h2 style="margin:0 0 8px">${escapeHtml(l)}</h2>` : l === '' ? '<br>' : `<div style="padding:2px 0${l.startsWith('You kept') ? ';font-size:18px;font-weight:bold' : ''}">${escapeHtml(l)}</div>`))
    .join('')}</div>`;
  return { month, subject: `Work Tracker summary - ${monthName(month)}: you kept ${kes(row.kept)}`, text, html };
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Called on the 1st of each month by a scheduled GitHub workflow (the server itself may be asleep, so it cannot time this).
exports.cron = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ message: 'CRON_SECRET is not set on the server' });
  if (!safeEqual(req.headers['x-cron-secret'] || '', secret)) return res.status(401).json({ message: 'Not allowed' });
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : lastMonthKey();
  const force = req.query.force === '1';
  const result = { month, sent: 0, skipped: 0, failed: 0 };
  const list = await Settings.find({ monthlySummaryEmail: true }).select('owner lastSummarySent').lean();
  for (const s of list) {
    try {
      if (!force && s.lastSummarySent === month) { result.skipped += 1; continue; }
      const user = await User.findById(s.owner).select('email').lean();
      if (!user || !user.email) { result.skipped += 1; continue; }
      await sendMonthlySummaryEmail(user.email, await buildSummary(s.owner, month));
      await Settings.updateOne({ owner: s.owner }, { $set: { lastSummarySent: month } });
      result.sent += 1;
    } catch (err) {
      console.error('Monthly summary failed for', String(s.owner), err.message);
      result.failed += 1;
    }
  }
  return res.status(result.failed && !result.sent ? 500 : 200).json(result);
};

// the text of last month's summary, for the "open in WhatsApp" button
exports.preview = async (req, res) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : lastMonthKey();
    const { subject, text } = await buildSummary(req.user.id, month);
    res.json({ month, subject, text });
  } catch (err) {
    res.status(500).json({ message: 'Failed to build the summary', error: err.message });
  }
};

// send last month's summary to the signed-in user's email right now (also a way to test the email setup)
exports.emailMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('email').lean();
    if (!user || !user.email) return res.status(400).json({ message: 'Your account has no email address' });
    await sendMonthlySummaryEmail(user.email, await buildSummary(req.user.id, lastMonthKey()));
    res.json({ ok: true, to: user.email });
  } catch (err) {
    res.status(500).json({ message: `Could not send the email: ${err.message}` });
  }
};