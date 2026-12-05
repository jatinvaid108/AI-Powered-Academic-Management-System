import PDFDocument from 'pdfkit';

const label = (value) => value == null || value === '' ? 'Not available' : String(value);
const percent = (value) => value == null ? 'Incomplete' : `${Number(value).toFixed(2)}%`;

export function writeReportCardPdf(res, report, { official = false } = {}) {
  const document = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `${official ? 'Official' : 'Draft'} report card` } });
  const fileToken = String(report.student.admissionId || report.student.id || 'student').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80);
  res.status(200);
  res.set({ 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="${official ? 'official' : 'draft'}-report-card-${fileToken}.pdf"` });
  document.pipe(res);
  document.fontSize(18).text(label(report.school.name), { align: 'center' });
  document.fontSize(10).fillColor('#555').text(official ? 'OFFICIAL ISSUED REPORT CARD' : 'DRAFT — NOT AN OFFICIAL REPORT', { align: 'center' }).moveDown();
  document.fillColor('#111').fontSize(11);
  document.text(`Student: ${label(report.student.name)} (${label(report.student.admissionId)})`);
  document.text(`Session: ${label(report.session.name)}   Class: ${label(report.class.grade)} ${label(report.class.section)}`);
  document.text(`Examination: ${label(report.examination.name)}   Status: ${label(report.examination.status)}`).moveDown();
  document.fontSize(10).text('Subject', 48, document.y, { width: 220 });
  document.text('Score', 275, document.y - 12, { width: 90, align: 'right' });
  document.text('Maximum', 370, document.y - 12, { width: 90, align: 'right' });
  document.moveTo(48, document.y + 4).lineTo(547, document.y + 4).stroke('#999').moveDown(0.6);
  for (const subject of report.subjects) {
    if (document.y > 730) { document.addPage(); }
    document.text(label(subject.subjectName), 48, document.y, { width: 220 });
    document.text(subject.score == null ? 'Missing' : (subject.absence ? 'Absent (0)' : String(subject.score)), 275, document.y - 12, { width: 90, align: 'right' });
    document.text(String(subject.maxMarks), 370, document.y - 12, { width: 90, align: 'right' });
    document.moveDown(0.45);
  }
  document.moveDown().fontSize(11).text(`Total: ${label(report.totals.obtained)} / ${label(report.totals.maximum)}`);
  document.text(`Percentage: ${percent(report.totals.percentage)}`);
  document.text(`Overall grade: ${label(report.grade)}   Result: ${label(report.passStatus)}`);
  document.text(`Attendance: ${percent(report.attendance.rate)} (${report.attendance.present} present of ${report.attendance.marked} marked)`).moveDown();
  if (report.remark?.text) document.text(`Approved remark: ${report.remark.text}`);
  if (official) document.fontSize(8).fillColor('#555').text(`Issued ${new Date(report.issuedAt).toISOString().slice(0, 10)} · Snapshot version ${report.version}`, 48, 780, { align: 'center' });
  document.end();
}
