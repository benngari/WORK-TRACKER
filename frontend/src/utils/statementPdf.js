// Builds a client's Statement of Account as a neat, downloadable PDF (same look as the Payment Ledger report).
// The PDF libraries are loaded on demand, so they only download when someone exports.
const GREEN = [24, 136, 93];
const DARK = [30, 41, 55];
const STATUS_COLOURS = {
  Paid: [20, 109, 76],
  Pending: [180, 83, 9],
  'Partially Paid': [29, 78, 216],
  Overpaid: [126, 34, 206],
  Unmatched: [185, 28, 28],
};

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

// the dates written in the payment messages (a few shown, one per line)
const paidOnText = (r) => {
  const dates = (r.paidDates || []).map((p) => p.date);
  if (dates.length === 0) return r.paidOn ? fmtDate(r.paidOn) : '-';
  const shown = dates.slice(0, 3).map(fmtDate);
  if (dates.length > 3) shown.push(`+${dates.length - 3} more`);
  return shown.join('\n');
};

export async function buildStatementPdf({ clientName, periodText, rows, totals, preparedBy, unpaidOnly }) {
  const { jsPDF, autoTable } = await loadLibs();
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // header band
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, 78, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Statement of Account', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`${clientName}${unpaidOnly ? '  |  unpaid jobs only' : ''}`, 40, 58, { maxWidth: pageW - 300 });
  doc.setFontSize(9);
  const right = [`Period: ${periodText}`, `Generated: ${fmtDate(new Date())}`];
  if (preparedBy) right.push(`Prepared by: ${preparedBy}`);
  right.forEach((line, i) => doc.text(line, pageW - 40, 30 + i * 15, { align: 'right' }));

  const base = {
    margin: { left: 40, right: 40, bottom: 40 },
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 4.5, textColor: DARK, lineColor: [226, 232, 240], lineWidth: 0.5, overflow: 'linebreak' },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 250, 252] },
    footStyles: { fillColor: [238, 252, 246], textColor: [20, 109, 76], fontStyle: 'bold' },
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
  };

  const percent = totals.expected > 0 ? `${Math.round((totals.paid / totals.expected) * 100)}%` : '-';
  autoTable(doc, {
    ...base,
    startY: 96,
    head: [['TOTAL EXPECTED', 'TOTAL PAID', 'BALANCE DUE', 'COLLECTED', 'JOBS / CALLOUTS']],
    body: [[money(totals.expected), money(totals.paid), money(totals.balance + (totals.materialsBalance || 0)), percent, `${rows.length} / ${totals.callouts}`]], // incl. materials
    headStyles: { fillColor: [238, 252, 246], textColor: [20, 109, 76], fontStyle: 'bold', halign: 'center', fontSize: 8 },
    bodyStyles: { halign: 'center', fontStyle: 'bold', fontSize: 12, cellPadding: 8 },
    alternateRowStyles: {},
  });

  const columns = ['Date', 'Site', 'Job Card', 'Callouts', 'Expected', 'Paid', 'Balance', 'Paid On', 'Status'];
  autoTable(doc, {
    ...base,
    startY: doc.lastAutoTable.finalY + 22,
    head: [columns],
    body: rows.map((r) => [fmtDate(r.jobDate), r.site || '-', r.jobCardRef || '-', String(r.callouts ?? ''), money(r.expected), money(r.paid), money(r.balance), paidOnText(r), r.status || '']),
    foot: [['', '', 'TOTAL', String(totals.callouts), money(totals.expected), money(totals.paid), money(totals.balance), '', '']],
    columnStyles: {
      0: { cellWidth: 66 },
      3: { halign: 'center', cellWidth: 46 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { cellWidth: 70 },
      8: { cellWidth: 72 },
    },
    didParseCell: (data) => {
      if (data.section === 'foot' && [4, 5, 6].includes(data.column.index)) data.cell.styles.halign = 'right';
      if (data.section !== 'body') return;
      const raw = data.row.raw;
      if (data.column.index === 8 && STATUS_COLOURS[raw[8]]) {
        data.cell.styles.textColor = STATUS_COLOURS[raw[8]];
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.column.index === 6 && raw[6] !== money(0)) data.cell.styles.textColor = [180, 83, 9];
    },
  });

  // materials / expenses billed to the client, listed per job so the client can see what was bought
  const materialRows = [];
  rows.forEach((r) => {
    (r.materials || []).forEach((m) => {
      materialRows.push([
        fmtDate(m.date),
        `${r.site || '-'}${r.jobCardRef ? `\nJob card: ${r.jobCardRef}` : ''}${r.jobDate ? `\nVisit: ${fmtDate(r.jobDate)}` : ''}`,
        m.description || m.category || '-',
        money(m.amount),
        m.covered >= m.amount ? 'Paid' : m.covered > 0 ? `Paid ${money(m.covered)}` : 'Unpaid',
      ]);
    });
  });
  if (materialRows.length > 0) {
    autoTable(doc, {
      ...base,
      startY: doc.lastAutoTable.finalY + 22,
      head: [['Date', 'For job', 'What it was (description)', 'Amount', 'Status']],
      body: materialRows,
      foot: [['', '', 'MATERIALS BALANCE', money(totals.materialsBalance), '']],
      columnStyles: { 0: { cellWidth: 66 }, 1: { cellWidth: 150 }, 3: { halign: 'right' }, 4: { cellWidth: 90 } },
      didParseCell: (data) => {
        if (data.section === 'foot' && data.column.index === 3) data.cell.styles.halign = 'right';
      },
    });
  }

  // closing line: what is still owed
  let y = doc.lastAutoTable.finalY + 26;
  if (y > pageH - 80) {
    doc.addPage();
    y = 60;
  }
  const due = totals.balance + (totals.materialsBalance || 0);
  const owing = due > 0;
  doc.setFillColor(...(owing ? [254, 243, 224] : [220, 244, 232]));
  doc.roundedRect(40, y - 16, pageW - 80, 36, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...(owing ? [180, 83, 9] : [20, 109, 76]));
  doc.text(owing ? `Balance due: ${money(due)}${totals.materialsBalance > 0 ? ` (includes ${money(totals.materialsBalance)} materials)` : ''}` : 'This account is settled. Thank you.', 56, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('"Paid On" is the date written in each payment message.', pageW - 56, y + 6, { align: 'right' });

  // page footers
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