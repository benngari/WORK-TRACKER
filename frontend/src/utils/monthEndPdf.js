// One PDF for month-end: your earnings for the month, then a statement for every client who still owes you.
const GREEN = [24, 136, 93];
const DARK = [30, 41, 55];
const LIGHT = [236, 253, 245];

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

function band(doc, title, subtitle, right) {
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(title, 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(subtitle, 40, 56);
  if (right) doc.text(right, pageW - 40, 36, { align: 'right' });
}

export async function buildMonthEndPdf({ monthLabel, summary, clients, casualCost, preparedBy }) {
  const { jsPDF, autoTable } = await loadLibs();
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const today = fmtDate(new Date());
  const totalDue = clients.reduce((s, c) => s + c.totals.balance + c.totals.materials, 0);

  // ---- page 1: the month ----
  band(doc, 'Month-End Summary', monthLabel + (preparedBy ? `  |  Prepared by ${preparedBy}` : ''), `Generated: ${today}`);
  autoTable(doc, {
    startY: 96,
    head: [['My earnings', monthLabel]],
    body: [
      ['Job payments received', money(summary.jobIncome)],
      ['Other income', money(summary.otherIncome)],
      ['Expenses paid back by clients', money(summary.expensesRefunded)],
      ['Expenses', `- ${money(summary.expenses)}`],
      ['Net fares (spent minus paid back)', `- ${money(summary.netFares)}`],
    ],
    foot: [['WHAT I KEPT', money(summary.kept)]],
    headStyles: { fillColor: GREEN },
    footStyles: { fillColor: LIGHT, textColor: DARK, fontSize: 11 },
    styles: { fontSize: 10 },
    columnStyles: { 1: { halign: 'right', cellWidth: 150 } },
    didParseCell: (d) => { if (d.section !== 'body' && d.column.index === 1) d.cell.styles.halign = 'right'; },
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  let y = doc.lastAutoTable.finalY + 14;
  doc.text(`Visits in the month: ${summary.visits}`, 40, y);
  if (casualCost > 0) {
    y += 13;
    doc.text(`Casual labour recorded in the month: ${money(casualCost)} (not deducted above)`, 40, y);
  }

  if (clients.length > 0) {
    autoTable(doc, {
      startY: y + 16,
      head: [['Money still owed to me', 'Jobs', 'Balance due', 'Materials due', 'Total']],
      body: clients.map((c) => [c.name, String(c.totals.count), money(c.totals.balance), money(c.totals.materials), money(c.totals.balance + c.totals.materials)]),
      foot: [['TOTAL OWED', '', '', '', money(totalDue)]],
      headStyles: { fillColor: GREEN },
      footStyles: { fillColor: LIGHT, textColor: DARK },
      styles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right', cellWidth: 40 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      didParseCell: (d) => { if (d.section !== 'body' && d.column.index >= 1) d.cell.styles.halign = 'right'; },
    });
  } else {
    doc.setFontSize(11);
    doc.setTextColor(...GREEN);
    doc.text('No client owes you anything right now.', 40, y + 30);
  }

  // ---- one statement per client ----
  clients.forEach((c) => {
    doc.addPage();
    band(doc, 'Statement of Account', c.name, `As at ${today}`);
    autoTable(doc, {
      startY: 96,
      body: [[`Expected\n${money(c.totals.expected)}`, `Paid\n${money(c.totals.paid)}`, `Balance due\n${money(c.totals.balance)}`, `Materials due\n${money(c.totals.materials)}`]],
      theme: 'grid',
      styles: { halign: 'center', fontSize: 10, fontStyle: 'bold', textColor: DARK, cellPadding: 8 },
    });
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 14,
      head: [['Date', 'Site', 'Job card', 'Callouts', 'Expected', 'Paid', 'Balance', 'Status']],
      body: c.rows.map((r) => [fmtDate(r.jobDate), r.site || '-', r.jobCardRef || '-', String(r.callouts ?? ''), money(r.expected), money(r.paid), money(r.balance), r.status || '']),
      foot: [['', '', 'TOTAL', '', money(c.totals.expected), money(c.totals.paid), money(c.totals.balance), '']],
      headStyles: { fillColor: GREEN },
      footStyles: { fillColor: LIGHT, textColor: DARK },
      styles: { fontSize: 8.5 },
      columnStyles: { 0: { cellWidth: 62 }, 3: { halign: 'right', cellWidth: 44 }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
      didParseCell: (d) => { if (d.section !== 'body' && [3, 4, 5, 6].includes(d.column.index)) d.cell.styles.halign = 'right'; },
    });

    const mats = [];
    c.rows.forEach((r) => (r.materials || []).forEach((m) => mats.push({ r, m })));
    if (mats.length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 16,
        head: [['Date', 'For job', 'What it was (description)', 'Amount', 'Status']],
        body: mats.map(({ r, m }) => {
          const left = Math.max(0, (m.amount || 0) - (m.covered || 0));
          return [
            fmtDate(m.date),
            `${r.site || '-'}${r.jobCardRef ? `\nJob card: ${r.jobCardRef}` : ''}${r.jobDate ? `\nVisit: ${fmtDate(r.jobDate)}` : ''}`,
            m.description || m.category || '-',
            money(m.amount),
            left <= 0 ? 'Paid' : (m.covered || 0) > 0 ? `Paid ${money(m.covered)}` : 'Unpaid',
          ];
        }),
        foot: [['', '', 'MATERIALS BALANCE', money(c.totals.materials), '']],
        headStyles: { fillColor: GREEN },
        footStyles: { fillColor: LIGHT, textColor: DARK },
        styles: { fontSize: 8.5 },
        columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 150 }, 3: { halign: 'right' }, 4: { cellWidth: 80 } },
        didParseCell: (d) => { if (d.section !== 'body' && d.column.index === 3) d.cell.styles.halign = 'right'; },
      });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...DARK);
    doc.text(`Balance due: ${money(c.totals.balance + c.totals.materials)}${c.totals.materials > 0 ? ` (includes ${money(c.totals.materials)} materials)` : ''}`, 40, doc.lastAutoTable.finalY + 22);
  });

  // page numbers
  const pages = doc.getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${pages}`, pageW - 40, pageH - 20, { align: 'right' });
  }
  return doc;
}