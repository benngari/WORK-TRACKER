const Expense = require('../models/Expense');
const PaymentAllocation = require('../models/PaymentAllocation');

// Expenses you marked "show on the client's statement", per job, with how much of each has been paid back.
// Returns { [jobId]: { items: [...], total, covered, balance } }
async function billedMaterials(ownerId, jobIds) {
  const out = {};
  if (!jobIds || !jobIds.length) return out;
  const expenses = await Expense.find({ owner: ownerId, billToClient: true, job: { $in: jobIds } }).sort({ date: 1 }).lean();
  if (!expenses.length) return out;
  const allocs = await PaymentAllocation.find({
    owner: ownerId,
    allocationType: 'Expense',
    expense: { $in: expenses.map((e) => e._id) },
  })
    .select('expense amount')
    .lean();
  const paidBack = {};
  allocs.forEach((a) => {
    paidBack[String(a.expense)] = (paidBack[String(a.expense)] || 0) + a.amount;
  });
  expenses.forEach((e) => {
    const row = out[String(e.job)] || (out[String(e.job)] = { items: [], total: 0, covered: 0, balance: 0 });
    const covered = Math.min(e.amount, paidBack[String(e._id)] || 0);
    row.items.push({ date: e.date, description: e.description || e.category, category: e.category, amount: e.amount, covered });
    row.total += e.amount;
    row.covered += covered;
    row.balance += e.amount - covered;
  });
  return out;
}

module.exports = { billedMaterials };