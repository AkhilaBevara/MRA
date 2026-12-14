const PDFDocument = require('pdfkit');

function buildCitationsPDF(papersText, format, res) {
  const doc = new PDFDocument({ margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="citations_${format}.pdf"`);
  doc.pipe(res);

  doc.fontSize(18).text(`Research Citations (${format.toUpperCase()})`, { underline: true });
  doc.moveDown();
  doc.fontSize(11).text(papersText, { lineGap: 4 });
  doc.end();
}

function buildPrescriptionPDF(analysis, res) {
  const doc = new PDFDocument({ margin: 45 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="prescription_analysis.pdf"');
  doc.pipe(res);

  doc.fontSize(18).text('Prescription Educational Summary', { align: 'center' });
  doc.moveDown(0.5);
  doc
    .fontSize(9)
    .fillColor('#b91c1c')
    .text(
      'DISCLAIMER: This report is for educational purposes only. Follow your prescriber\'s instructions and never change your dose without consulting a qualified healthcare professional.',
      { align: 'center' }
    );
  doc.fillColor('#000000').moveDown();

  (analysis.explanations || []).forEach((med, idx) => {
    doc.fontSize(14).text(`${idx + 1}. ${med.drugName}`, { underline: true });
    doc.fontSize(10);
    doc.text(`Why typically prescribed: ${med.whyPrescribed}`);
    doc.text(`When to take: ${med.whenToTake}`);
    doc.text(`How to take: ${med.howToTake}`);
    if (med.foodAlcoholCautions) doc.text(`Food/Alcohol cautions: ${med.foodAlcoholCautions}`);
    if (med.missedDoseGuidance) doc.text(`Missed dose: ${med.missedDoseGuidance}`);
    if (med.storage) doc.text(`Storage: ${med.storage}`);
    doc.moveDown(0.7);
  });

  if (analysis.dailySchedule?.length) {
    doc.fontSize(13).text('Daily Dosage Schedule', { underline: true });
    doc.moveDown(0.3);
    analysis.dailySchedule.forEach((slot) => {
      doc.fontSize(10).text(`• ${slot.timeOfDay}: ${(slot.medicines || []).join(', ')} (${slot.notes || ''})`);
    });
    doc.moveDown();
  }

  if (analysis.questionsForDoctor?.length) {
    doc.fontSize(13).text('Questions to Ask Your Doctor / Pharmacist', { underline: true });
    doc.moveDown(0.3);
    analysis.questionsForDoctor.forEach((q) => doc.fontSize(10).text(`- ${q}`));
  }

  doc.end();
}

module.exports = { buildCitationsPDF, buildPrescriptionPDF };
