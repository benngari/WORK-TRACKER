// "Ask my data": reads a plain-English question like "how much did DTE owe me in November?"
// and answers it from the numbers the app already keeps. Rule based - no outside service.

const MONTHS = { january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7, september: 8, sept: 8, sep: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11 };
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STOP = new Set(['the', 'and', 'for', 'how', 'much', 'many', 'did', 'does', 'do', 'what', 'was', 'were', 'who', 'which', 'when', 'from', 'with', 'this', 'that', 'last', 'month', 'year', 'week', 'today', 'owe', 'owes', 'owed', 'me', 'my', 'pay', 'paid', 'all', 'jobs', 'job', 'site', 'sites', 'client', 'clients', 'bank', 'branch', 'limited', 'ltd', 'company', 'work', 'visit', 'visits', 'unpaid', 'pending', 'balance', 'outstanding', 'total', 'show', 'tell', 'have', 'has', 'are', 'there', 'any', 'get', 'got', 'been']);

const money = (n) => `KES ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s) => norm(s).split(' ').filter(Boolean);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---- dates (Kenya is UTC+3) ----
const kenya = (d) => { const x = new Date(new Date(d).getTime() + 3 * 3600 * 1000); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), dow: x.getUTCDay() }; };
const startOf = (y, m, d) => new Date(Date.UTC(y, m, d, 0, 0, 0) - 3 * 3600 * 1000);
const endOf = (y, m, d) => new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - 3 * 3600 * 1000);
const fmtDay = (d) => { const k = kenya(d); return `${k.d} ${MONTH_NAMES[k.m].slice(0, 3)} ${k.y}`; };

function parsePeriod(question, now) {
  const q = norm(question);
  const t = kenya(now);
  const mk = (from, to, label) => ({ from, to, label });
  if (/\btoday\b/.test(q)) return mk(startOf(t.y, t.m, t.d), endOf(t.y, t.m, t.d), 'today');
  if (/\byesterday\b/.test(q)) return mk(startOf(t.y, t.m, t.d - 1), endOf(t.y, t.m, t.d - 1), 'yesterday');
  const mondayShift = (t.dow + 6) % 7;
  if (/\bthis week\b/.test(q)) return mk(startOf(t.y, t.m, t.d - mondayShift), endOf(t.y, t.m, t.d), 'this week');
  if (/\blast week\b/.test(q)) return mk(startOf(t.y, t.m, t.d - mondayShift - 7), endOf(t.y, t.m, t.d - mondayShift - 1), 'last week');
  const days = q.match(/\blast (\d{1,3}) days\b/);
  if (days) return mk(startOf(t.y, t.m, t.d - Number(days[1]) + 1), endOf(t.y, t.m, t.d), `the last ${days[1]} days`);
  if (/\bthis month\b/.test(q)) return mk(startOf(t.y, t.m, 1), endOf(t.y, t.m + 1, 0), `${MONTH_NAMES[t.m]} ${t.y}`);
  if (/\blast month\b/.test(q)) { const d = new Date(Date.UTC(t.y, t.m - 1, 1)); return mk(startOf(d.getUTCFullYear(), d.getUTCMonth(), 1), endOf(d.getUTCFullYear(), d.getUTCMonth() + 1, 0), `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`); }
  if (/\bthis year\b/.test(q)) return mk(startOf(t.y, 0, 1), endOf(t.y, 11, 31), String(t.y));
  if (/\blast year\b/.test(q)) return mk(startOf(t.y - 1, 0, 1), endOf(t.y - 1, 11, 31), String(t.y - 1));
  const words = q.split(' ');
  for (let i = 0; i < words.length; i += 1) {
    if (Object.prototype.hasOwnProperty.call(MONTHS, words[i])) {
      const month = MONTHS[words[i]];
      // "may" is also a word: only treat it as a month when a year follows or it is not the question word
      if (words[i] === 'may' && !/\b(in|of|for|during)\s+may\b|\bmay\s+20\d\d\b/.test(q)) continue;
      const yearWord = words[i + 1] && /^20\d\d$/.test(words[i + 1]) ? Number(words[i + 1]) : null;
      let year = yearWord || t.y;
      if (!yearWord && month > t.m) year -= 1; // a month that has not come yet this year means last year's
      return mk(startOf(year, month, 1), endOf(year, month + 1, 0), `${MONTH_NAMES[month]} ${year}`);
    }
  }
  const yr = q.match(/\b(20\d\d)\b/);
  if (yr) return mk(startOf(Number(yr[1]), 0, 1), endOf(Number(yr[1]), 11, 31), yr[1]);
  return null; // all time
}

const inRange = (date, p) => {
  if (!p) return true;
  if (!date) return false;
  const t = new Date(date).getTime();
  return t >= p.from.getTime() && t <= p.to.getTime();
};

// ---- who / which site is the question about ----
function findClient(question, clients) {
  const q = norm(question);
  const qt = new Set(tokens(question));
  let best = null;
  clients.forEach((c) => {
    const name = norm(c.name);
    if (!name) return;
    let score = 0;
    if ((` ${q} `).includes(` ${name} `)) score = name.length + 100;
    else {
      const nt = tokens(c.name).filter((x) => !STOP.has(x));
      if (nt.length && nt.every((x) => qt.has(x))) score = nt.join('').length + 50;
    }
    if (score && (!best || score > best.score)) best = { client: c, score };
  });
  return best ? best.client : null;
}

function findSite(question, jobs) {
  const qt = new Set(tokens(question));
  const seen = {};
  jobs.forEach((j) => { if (j.siteLabel) seen[j.siteLabel] = true; });
  let best = null;
  let tie = false;
  Object.keys(seen).forEach((label) => {
    const st = tokens(label).filter((x) => x.length >= 4 && !STOP.has(x));
    const hits = st.filter((x) => qt.has(x)).length;
    if (!hits) return;
    if (!best || hits > best.hits) { best = { label, hits }; tie = false; } else if (hits === best.hits && label !== best.label) tie = true;
  });
  return best && !tie ? best.label : null;
}

function findCasual(question, casuals) {
  const qt = new Set(tokens(question));
  const hits = casuals.filter((c) => tokens(c.name).some((x) => x.length > 1 && qt.has(x)));
  return hits.length === 1 ? hits[0] : null;
}

// ---- the answer builders ----
const jobsFor = (data, filter) => data.jobs.filter((j) => (!filter.clientId || j.clientId === filter.clientId) && (!filter.siteLabel || j.siteLabel === filter.siteLabel));
const whoText = (f) => (f.clientName ? f.clientName : f.siteLabel ? f.siteLabel : 'your clients');
const periodText = (p, fallback = 'all time') => (p ? p.label : fallback);
// "in November 2026", "in this week", "today" - or "overall" when no period was asked for
const W = (p) => (p ? (['today', 'yesterday', 'this week', 'last week'].includes(p.label) ? p.label : `in ${p.label}`) : 'overall');

function answerOwe(data, f, period, question) {
  const q = norm(question);
  let jobs = jobsFor(data, f).filter((j) => j.balance > 0 || j.materialsBalance > 0);
  const overallTotal = jobs.reduce((s, j) => s + j.balance + j.materialsBalance, 0);
  // "who owes me / which client owes me": rank the clients
  if (!f.clientId && !f.siteLabel && /\b(who|which clients?|which client|most)\b/.test(q)) {
    const by = {};
    jobs.filter((j) => inRange(j.firstVisit, period)).forEach((j) => { by[j.clientName] = (by[j.clientName] || 0) + j.balance + j.materialsBalance; });
    const lines = Object.entries(by).map(([label, v]) => ({ label, value: money(v), amount: v })).sort((a, b) => b.amount - a.amount);
    const total = lines.reduce((s, l) => s + l.amount, 0);
    if (!lines.length) return { title: 'Nobody owes you', answer: `Nobody owes you anything for ${periodText(period)}.`, lines: [] };
    return { title: 'Who owes you', answer: `${lines[0].label} owes you the most: ${lines[0].value}. In total ${money(total)} is owed to you (${periodText(period)}).`, lines: lines.slice(0, 12).map(({ label, value }) => ({ label, value })) };
  }
  const inPeriod = jobs.filter((j) => inRange(j.firstVisit, period));
  const total = inPeriod.reduce((s, j) => s + j.balance + j.materialsBalance, 0);
  const who = whoText(f);
  if (!inPeriod.length) {
    const extra = period && overallTotal > 0 ? ` Overall ${f.clientName || f.siteLabel || 'everyone'} still owes you ${money(overallTotal)} for other dates.` : '';
    return { title: `${who}: nothing owed`, answer: `Nothing is owed${f.clientName || f.siteLabel ? ` by ${who}` : ''}${period ? ` for work started ${W(period)}` : ''}.${extra}`, lines: [] };
  }
  const lines = inPeriod.sort((a, b) => new Date(b.firstVisit) - new Date(a.firstVisit)).slice(0, 12).map((j) => ({ label: `${fmtDay(j.firstVisit)} - ${j.siteLabel || 'No site'}${j.jobCardRef ? ` (${j.jobCardRef})` : ''}`, value: money(j.balance + j.materialsBalance) }));
  const verb = who === 'your clients' ? 'Your clients owe' : `${who} owes`;
  let answer = `${verb} you ${money(total)} for ${plural(inPeriod.length, 'unpaid job', 'unpaid jobs')} (${period ? `work started ${W(period)}` : 'all dates'}).`;
  if (period && overallTotal > total) answer += ` Counting every date, ${f.clientName || f.siteLabel || 'the total'} owes you ${money(overallTotal)}.`;
  const mat = inPeriod.reduce((s, j) => s + j.materialsBalance, 0);
  if (mat > 0) answer += ` That includes ${money(mat)} for materials you bought.`;
  return { title: `${who === 'your clients' ? 'Clients owe' : `${who} owes`} ${money(total)}`, answer, lines };
}

function answerPaid(data, f, period) {
  const rows = data.payments.filter((p) => inRange(p.date, period) && (!f.clientId || p.clientId === f.clientId) && (!f.siteLabel || p.siteLabel === f.siteLabel));
  const jobPay = rows.filter((p) => p.type === 'Payment').reduce((s, p) => s + p.amount, 0);
  const fares = rows.filter((p) => p.type === 'Fare').reduce((s, p) => s + p.amount, 0);
  const exp = rows.filter((p) => p.type === 'Expense').reduce((s, p) => s + p.amount, 0);
  const who = f.clientName || f.siteLabel || 'your clients';
  if (!rows.length) return { title: 'No payments', answer: `No payments from ${who} ${W(period)}.`, lines: [] };
  const by = {};
  rows.filter((p) => p.type === 'Payment').forEach((p) => { by[p.clientName] = (by[p.clientName] || 0) + p.amount; });
  const lines = (f.clientId || f.siteLabel ? [] : Object.entries(by).map(([label, v]) => ({ label, value: money(v), amount: v })).sort((a, b) => b.amount - a.amount).slice(0, 10).map(({ label, value }) => ({ label, value })));
  if (fares) lines.push({ label: 'Fares paid back', value: money(fares) });
  if (exp) lines.push({ label: 'Expenses paid back', value: money(exp) });
  return { title: `${who} paid ${money(jobPay)}`, answer: `${who === 'your clients' ? 'Clients' : who} paid you ${money(jobPay)} for jobs (${period ? periodText(period) : 'all time'}).${fares ? ` Plus ${money(fares)} in fares.` : ''}${exp ? ` Plus ${money(exp)} for expenses.` : ''}`, lines };
}

function answerEarned(data, period) {
  const p = period || null;
  const jobIncome = data.payments.filter((x) => inRange(x.date, p) && x.type === 'Payment').reduce((s, x) => s + x.amount, 0);
  const refunded = data.payments.filter((x) => inRange(x.date, p) && x.type === 'Expense').reduce((s, x) => s + x.amount, 0);
  const faresBack = data.payments.filter((x) => inRange(x.date, p) && x.type === 'Fare').reduce((s, x) => s + x.amount, 0);
  const other = data.otherIncome.filter((x) => inRange(x.date, p)).reduce((s, x) => s + x.amount, 0);
  const expenses = data.expenses.filter((x) => inRange(x.date, p)).reduce((s, x) => s + x.amount, 0);
  const faresSpent = data.visits.filter((x) => inRange(x.date, p)).reduce((s, x) => s + (x.fare || 0), 0);
  const netFares = faresSpent - faresBack;
  const kept = jobIncome + other + refunded - expenses - netFares;
  return {
    title: `You kept ${money(kept)}`,
    answer: `${p ? `For ${p.label}` : 'Overall'} you received ${money(jobIncome)} for jobs${other ? ` and ${money(other)} other income` : ''}. After ${money(expenses)} expenses${netFares > 0 ? ` and ${money(netFares)} net fares` : ''}, you kept ${money(kept)}.`,
    lines: [
      { label: 'Job payments received', value: money(jobIncome) },
      { label: 'Other income', value: money(other) },
      { label: 'Expenses paid back by clients', value: money(refunded) },
      { label: 'Expenses', value: `- ${money(expenses)}` },
      { label: 'Net fares', value: `- ${money(netFares)}` },
      { label: 'What you kept', value: money(kept) },
    ],
  };
}

function answerExpenses(data, f, period, question) {
  const q = norm(question);
  let rows = data.expenses.filter((e) => inRange(e.date, period));
  let about = '';
  const catHit = [...new Set(data.expenses.map((e) => e.category).filter(Boolean))].find((c) => (` ${q} `).includes(` ${norm(c)} `));
  const wordHit = q.match(/\b(?:on|for)\s+([a-z]{3,})\b/);
  if (catHit) { rows = rows.filter((e) => e.category === catHit); about = ` on ${catHit.toLowerCase()}`; }
  else if (wordHit && !MONTHS[wordHit[1]] && !STOP.has(wordHit[1]) && !['clients', 'month', 'year', 'week'].includes(wordHit[1])) {
    const w = wordHit[1];
    const narrowed = rows.filter((e) => norm(`${e.category} ${e.description}`).includes(w));
    if (narrowed.length) { rows = narrowed; about = ` on ${w}`; }
  }
  if (f.clientId) rows = rows.filter((e) => e.clientId === f.clientId);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  if (!rows.length) return { title: 'No expenses', answer: `No expenses${about} ${W(period)}.`, lines: [] };
  const by = {};
  rows.forEach((e) => { by[e.category || 'Other'] = (by[e.category || 'Other'] || 0) + e.amount; });
  const lines = Object.entries(by).map(([label, v]) => ({ label, value: money(v), amount: v })).sort((a, b) => b.amount - a.amount).map(({ label, value }) => ({ label, value }));
  return { title: `Expenses ${money(total)}`, answer: `You spent ${money(total)}${about} ${W(period)} (${plural(rows.length, 'expense', 'expenses')}).`, lines };
}

function answerVisits(data, f, period) {
  const rows = data.visits.filter((v) => inRange(v.date, period) && (!f.clientId || v.clientId === f.clientId) && (!f.siteLabel || v.siteLabel === f.siteLabel));
  const who = f.clientName || f.siteLabel || 'all clients';
  if (!rows.length) return { title: 'No visits', answer: `No visits for ${who} ${W(period)}.`, lines: [] };
  const days = new Set(rows.map((v) => `${v.clientId}|${new Date(v.date).toISOString().slice(0, 10)}`)).size;
  const by = {};
  rows.forEach((v) => { by[v.clientName] = (by[v.clientName] || 0) + 1; });
  const lines = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, n]) => ({ label, value: plural(n, 'visit', 'visits') }));
  return { title: `${plural(rows.length, 'visit', 'visits')}`, answer: `${who === 'all clients' ? 'You' : `For ${who}, you`} made ${plural(rows.length, 'visit', 'visits')} ${W(period)}.`, lines: f.clientId ? [] : lines };
}

function answerCasuals(data, casual, period, question) {
  const q = norm(question);
  const pays = (data.casualPays || []).filter((p) => inRange(p.date, period) && (!casual || p.casualId === casual.id));
  const work = (data.casualWork || []).filter((w) => inRange(w.date, period) && (!casual || w.casualId === casual.id));
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  const earned = work.reduce((s, w) => s + w.amount, 0);
  const days = work.reduce((s, w) => s + (w.days || 0), 0);
  if (/\b(pay|paid)\b/.test(q) && !/\bowe\b/.test(q)) {
    return { title: `Paid ${money(paid)}`, answer: `You paid ${casual ? casual.name : 'your casuals'} ${money(paid)} ${W(period)}.`, lines: [] };
  }
  if (/\b(days|worked|work)\b/.test(q) && !/\bowe\b/.test(q)) {
    return { title: `${days} days`, answer: `${casual ? casual.name : 'Your casuals'} worked ${days} ${days === 1 ? 'day' : 'days'} ${W(period)} and earned ${money(earned)}.`, lines: [] };
  }
  const list = casual ? [casual] : (data.casuals || []).filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance);
  const total = list.reduce((s, c) => s + Math.max(0, c.balance), 0);
  if (casual) return { title: `${casual.name}: ${money(Math.max(0, casual.balance))}`, answer: casual.balance > 0 ? `You owe ${casual.name} ${money(casual.balance)} (earned ${money(casual.earned)}, paid ${money(casual.paid)}).` : casual.balance < 0 ? `${casual.name} owes you an advance of ${money(-casual.balance)}.` : `${casual.name} is fully paid.`, lines: [] };
  if (!list.length) return { title: 'Casuals are paid', answer: 'You do not owe any casual anything.', lines: [] };
  return { title: `You owe casuals ${money(total)}`, answer: `You owe your casuals ${money(total)} in total.`, lines: list.slice(0, 12).map((c) => ({ label: c.name, value: money(c.balance) })) };
}

const HELP = {
  title: 'I could not tell what you meant',
  answer: 'Try a question like one of these:',
  lines: [
    { label: 'How much does DTE owe me?', value: '' },
    { label: 'How much did DTE owe me in November?', value: '' },
    { label: 'Who owes me the most?', value: '' },
    { label: 'How much did I earn last month?', value: '' },
    { label: 'How much did I spend on materials in December?', value: '' },
    { label: 'How many visits did I do this week?', value: '' },
    { label: 'How much do I owe casuals?', value: '' },
  ],
  help: true,
};

function answerQuestion(question, data, now = new Date()) {
  const raw = String(question || '').trim();
  if (!raw) return { ...HELP, title: 'Ask me something' };
  const q = norm(raw);
  const period = parsePeriod(raw, now);
  const casual = findCasual(raw, data.casuals || []);
  const client = findClient(raw, data.clients || []);
  const siteLabel = client ? null : findSite(raw, data.jobs || []);
  const f = { clientId: client ? client.id : null, clientName: client ? client.name : null, siteLabel };
  const has = (re) => re.test(q);

  let out;
  if (has(/\bcasuals?\b|\blabou?r\b/) || (casual && !client)) out = answerCasuals(data, casual, period, raw);
  else if (has(/\b(owe|owes|owed|owing|outstanding|unpaid|pending|balance|arrears)\b/) || has(/\bwho (has not|hasn t|have not|didn t|did not) paid\b/)) out = answerOwe(data, f, period, raw);
  else if (has(/\b(earn|earned|earning|earnings|kept|keep|profit|income|made|make|take home)\b/) && !f.clientId) out = answerEarned(data, period);
  else if (has(/\b(spend|spent|expense|expenses|cost|costs|bought|buy|fuel|materials|airtime)\b/)) out = answerExpenses(data, f, period, raw);
  else if (has(/\b(visit|visits|callout|callouts|attended|attendance|days worked|worked)\b/) || has(/\bhow many (days|times)\b/)) out = answerVisits(data, f, period);
  else if (has(/\b(paid|pay|payment|payments|received|receive|came in|come in|got paid)\b/)) out = answerPaid(data, f, period);
  else if (has(/\b(earn|earned|income|made)\b/)) out = answerPaid(data, f, period);
  else out = { ...HELP };

  return { question: raw, period: period ? period.label : 'all time', client: f.clientName, site: f.siteLabel, ...out };
}

module.exports = { answerQuestion, parsePeriod, findClient, findSite, findCasual, money };