// A casual's statement: the work done at each site, what was paid, and the balance - a neat PDF to show them.
const GREEN = [24, 136, 93];
const DARK = [30, 41, 55];

const fmtDate = (d) => {
  const x = new Date(d);
  if (!d || isNaN(x)) return '-';
  return x.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
};
const money = (n) => `KES ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const siteText = (s) => {
  if (!s) return 'General work';
  if (s.siteType === 'Bank') return [s.bankName, s.branch].filter(Boolean).join(' - ');
  return s.siteName || '-';
};

// right-align the money columns in the header and footer rows too
const rightCols = (cols) => (d) => {
  if (d.section !== 'body' && cols.includes(d.column.index)) d.cell.styles.halign = 'right';
};

async function loadLibs() {
  const pdfMod = await import('jspdf');
  const jsPDF = pdfMod.jsPDF || (pdfMod.default && pdfMod.default.jsPDF) || pdfMod.default;
  const tableMod = await import('jspdf-autotable');
  const autoTable = [tableMod.default, tableMod.default && tableMod.default.default, tableMod.autoTable, tableMod.default && tableMod.default.autoTable].find(
    (f) => typeof f === 'function'
  );
  return { jsPDF, autoTable };
}

export async function buildCasualPdf({ casual, work, payments, totals, bySite }) {
  const { jsPDF, autoTable } = await loadLibs();
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Casual Work Statement', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(casual.name + (casual.phone ? `  |  ${casual.phone}` : ''), 40, 56);
  doc.text(`Generated: ${fmtDate(new Date())}`, pageW - 40, 36, { align: 'right' });

  const money3 = [['Earned', money(totals.earned)], ['Paid', money(totals.paid)], [totals.balance >= 0 ? 'Balance owed' : 'Advance paid', money(Math.abs(totals.balance))]];
  autoTable(doc, {
    startY: 96,
    body: [money3.map(([k, v]) => `${k}\n${v}`)],
    theme: 'grid',
    styles: { halign: 'center', fontSize: 11, fontStyle: 'bold', textColor: DARK, cellPadding: 8 },
  });

  if (bySite && bySite.length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 16,
      head: [['Site', 'Days', 'Earned']],
      body: bySite.map((b) => [siteText(b.site), String(b.days), money(b.amount)]),
      headStyles: { fillColor: GREEN },
      styles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right', cellWidth: 60 }, 2: { halign: 'right', cellWidth: 100 } },
      didParseCell: rightCols([1, 2]),
    });
  }

  const workRows = [...work].sort((a, b) => new Date(a.date) - new Date(b.date));
  autoTable(doc, {
    startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 16 : 190,
    head: [['Date', 'Site', 'Days', 'Rate', 'Amount', 'Note']],
    body: workRows.map((w) => [fmtDate(w.date), siteText(w.site), String(w.days), money(w.rate), money(w.amount), w.description || '']),
    foot: [['', 'TOTAL', String(totals.days), '', money(totals.earned), '']],
    headStyles: { fillColor: GREEN },
    footStyles: { fillColor: [236, 253, 245], textColor: DARK },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 66 }, 2: { halign: 'right', cellWidth: 40 }, 3: { halign: 'right', cellWidth: 70 }, 4: { halign: 'right', cellWidth: 80 } },
    didParseCell: rightCols([2, 3, 4]),
  });

  const payRows = [...payments].sort((a, b) => new Date(a.date) - new Date(b.date));
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 16,
    head: [['Date paid', 'Method', 'Reference', 'Amount', 'Note']],
    body: payRows.length ? payRows.map((p) => [fmtDate(p.date), p.method, p.reference || '-', money(p.amount), p.notes || '']) : [['-', '-', '-', money(0), 'No payments yet']],
    foot: [['', '', 'TOTAL PAID', money(totals.paid), '']],
    headStyles: { fillColor: GREEN },
    footStyles: { fillColor: [236, 253, 245], textColor: DARK },
    styles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 66 }, 3: { halign: 'right', cellWidth: 90 } },
    didParseCell: rightCols([3]),
  });

  const y = doc.lastAutoTable.finalY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...DARK);
  doc.text(totals.balance > 0 ? `Balance still owed: ${money(totals.balance)}` : totals.balance < 0 ? `Paid in advance: ${money(-totals.balance)}` : 'Fully paid - nothing owed', 40, y);
  return doc;
}