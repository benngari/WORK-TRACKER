// Builds a quote or an invoice for one job as a neat A4 PDF (same look as the statement PDF).
// The PDF libraries are loaded on demand, so they only download when someone creates one.
const GREEN = [24, 136, 93];
const DARK = [30, 41, 55];
const GREY = [100, 116, 139];

const fmtDate = (d) => {
  const x = new Date(d);
  if (!d || isNaN(x)) return '-';
  return x.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
};
const money = (n) => `KES ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

async function loadLibs() {
  const pdfMod = await import('jspdf');
  const jsPDF = pdfMod.jsPDF || (pdfMod.default && pdfMod.default.jsPDF) || pdfMod.default;
  const tableMod = await import('jspdf-autotable');
  const autoTable = [tableMod.default, tableMod.default && tableMod.default.default, tableMod.autoTable, tableMod.default && tableMod.default.autoTable].find(
    (f) => typeof f === 'function'
  );
  return { jsPDF, autoTable };
}

// lines: [{ description, qty, rate, amount }]
export async function buildQuotePdf({ kind, number, issueDate, dueDate, business, client, siteText, jobCardRef, description, lines, subtotal, paid, balance, notes }) {
  const { jsPDF, autoTable } = await loadLibs();
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const isInvoice = kind === 'Invoice';

  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(isInvoice ? 'INVOICE' : 'QUOTE', 40, 44);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(business.name || '', 40, 66, { maxWidth: pageW - 260 });
  doc.setFontSize(9);
  [`No: ${number}`, `Date: ${fmtDate(issueDate)}`, `${isInvoice ? 'Due' : 'Valid until'}: ${fmtDate(dueDate)}`].forEach((line, i) =>
    doc.text(line, pageW - 40, 34 + i * 15, { align: 'right' })
  );

  let y = 122;
  doc.setTextColor(...GREY);
  doc.setFontSize(8);
  doc.text('FROM', 40, y);
  doc.text(isInvoice ? 'BILL TO' : 'PREPARED FOR', pageW / 2, y);
  doc.setTextColor(...DARK);
  doc.setFontSize(10);
  const from = [business.name, business.phone, business.email].filter(Boolean);
  const to = [client.name, client.contactPerson, client.phone].filter(Boolean);
  from.forEach((t, i) => doc.text(String(t), 40, y + 16 + i * 14, { maxWidth: pageW / 2 - 60 }));
  to.forEach((t, i) => doc.text(String(t), pageW / 2, y + 16 + i * 14, { maxWidth: pageW / 2 - 40 }));
  y += 16 + Math.max(from.length, to.length, 1) * 14 + 12;

  const job = [siteText ? `Site: ${siteText}` : '', jobCardRef ? `Job card: ${jobCardRef}` : '', description || ''].filter(Boolean);
  doc.setFontSize(9);
  doc.setTextColor(...GREY);
  job.forEach((t, i) => doc.text(t, 40, y + i * 13, { maxWidth: pageW - 80 }));
  y += job.length * 13 + 10;

  const foot = [['', '', isInvoice ? 'TOTAL' : 'TOTAL QUOTED', money(subtotal)]];
  if (isInvoice) {
    if (paid > 0) foot.push(['', '', 'Paid so far', money(paid)]);
    foot.push(['', '', 'BALANCE DUE', money(balance)]);
  }
  autoTable(doc, {
    startY: y,
    margin: { left: 40, right: 40, bottom: 60 },
    theme: 'grid',
    head: [['Description', 'Qty', 'Rate', 'Amount']],
    body: lines.map((l) => [l.description, String(l.qty), money(l.rate), money(l.amount)]),
    foot,
    showFoot: 'lastPage',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 5, textColor: DARK, lineColor: [226, 232, 240], lineWidth: 0.5, overflow: 'linebreak' },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [238, 252, 246], textColor: [20, 109, 76], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'center', cellWidth: 40 }, 2: { halign: 'right', cellWidth: 90 }, 3: { halign: 'right', cellWidth: 100 } },
    didParseCell: (data) => {
      if (data.section === 'foot' && data.column.index >= 2) data.cell.styles.halign = data.column.index === 2 ? 'right' : 'right';
    },
  });

  y = doc.lastAutoTable.finalY + 24;
  const blocks = [];
  if (isInvoice && business.paymentInfo) blocks.push(['How to pay', business.paymentInfo]);
  if (notes) blocks.push([isInvoice ? 'Notes' : 'Terms', notes]);
  blocks.forEach(([title, text]) => {
    if (y > pageH - 100) { doc.addPage(); y = 60; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...DARK);
    doc.text(title, 40, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GREY);
    const wrapped = doc.splitTextToSize(String(text), pageW - 80);
    doc.text(wrapped, 40, y + 14);
    y += 14 + wrapped.length * 12 + 14;
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated with Work Tracker', 40, pageH - 20);
    doc.text(`Page ${i} of ${pages}`, pageW - 40, pageH - 20, { align: 'right' });
  }
  return doc;
}