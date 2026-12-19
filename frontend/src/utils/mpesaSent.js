// Reads an M-PESA message for money you SENT (not received), e.g.
// "QLK3F2G1HJ Confirmed. Ksh1,500.00 sent to PETER KAMAU 0711222333 on 13/12/26 at 3:15 PM. New M-PESA balance is Ksh9,000.00. Transaction cost, Ksh7.00."
const toNumber = (s) => Number(String(s).replace(/,/g, ''));

export function parseMpesaSent(raw) {
  const message = String(raw || '').replace(/\s+/g, ' ').trim();
  const out = { code: '', amount: null, name: '', phone: '', date: '', time: '', fee: null, ok: false, warnings: [] };
  if (!message) return out;

  const code = message.match(/^([A-Z0-9]{8,12})\s+confirmed/i) || message.match(/^([A-Z0-9]{8,12})\b/);
  if (code) out.code = code[1].toUpperCase();
  else out.warnings.push('Could not find the transaction code');

  const amount = message.match(/Ksh\.?\s?([\d,]+(?:\.\d{1,2})?)\s+(?:sent to|paid to|transferred to)/i);
  if (amount) out.amount = toNumber(amount[1]);
  else out.warnings.push('This does not look like a message for money you sent');

  const to = message.match(/(?:sent to|paid to|transferred to)\s+(.+?)\s+on\s+\d{1,2}\/\d{1,2}\/\d{2,4}/i);
  if (to) {
    const phone = to[1].match(/((?:\+?254|0)\d{8,9})\s*$/);
    out.phone = phone ? phone[1] : '';
    out.name = to[1].replace(/((?:\+?254|0)\d{8,9})\s*$/, '').replace(/[.\s]+$/, '').trim();
  }

  const when = message.match(/on\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s?[AP]M)/i);
  if (when) {
    const year = Number(when[3]) < 100 ? 2000 + Number(when[3]) : Number(when[3]);
    out.date = `${year}-${String(when[2]).padStart(2, '0')}-${String(when[1]).padStart(2, '0')}`;
    out.time = when[4].toUpperCase();
  } else {
    out.warnings.push('Could not find the date');
  }

  const fee = message.match(/Transaction cost,?\s*Ksh\.?\s?([\d,]+(?:\.\d{1,2})?)/i);
  if (fee) out.fee = toNumber(fee[1]);

  out.ok = Boolean(out.code && out.amount && out.date);
  return out;
}

const last9 = (p) => String(p || '').replace(/\D/g, '').slice(-9);

// finds the one casual this message was sent to (by phone first, then by name); null if unsure
export function matchCasual(casuals, parsed) {
  if (!parsed) return null;
  const phone = last9(parsed.phone);
  if (phone.length === 9) {
    const byPhone = casuals.filter((c) => last9(c.phone) === phone);
    if (byPhone.length === 1) return byPhone[0];
  }
  const tokens = String(parsed.name || '').toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (tokens.length === 0) return null;
  const byName = casuals.filter((c) => {
    const have = String(c.name || '').toLowerCase().split(/\s+/);
    return tokens.some((t) => have.includes(t));
  });
  return byName.length === 1 ? byName[0] : null;
}