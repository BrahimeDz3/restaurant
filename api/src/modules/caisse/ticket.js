const PDFDocument = require('pdfkit');

const da = (c) => `${(c / 100).toFixed(2).replace('.', ',')} DA`;
const PAIEMENTS = { ESPECES: 'Espèces', CARTE: 'Carte bancaire' };

/** Écrit le ticket de caisse d'une vente en PDF dans le flux `out` (la réponse HTTP). */
function ecrireTicket(vente, out) {
  const doc = new PDFDocument({ size: [226, 600], margin: 14 }); // largeur d'un ticket de caisse (80 mm)
  doc.pipe(out);
  doc.fontSize(13).text('Restaurant', { align: 'center' });
  doc.fontSize(8).text('Ticket de caisse', { align: 'center' }).moveDown(0.5);
  doc.text(`Vente n°${vente.id}`);
  doc
    .text(new Date(vente.createdAt).toLocaleString('fr-FR', { timeZone: 'Africa/Algiers' }))
    .moveDown(0.5);
  doc.moveTo(14, doc.y).lineTo(212, doc.y).stroke().moveDown(0.5);
  for (const l of vente.lignes) {
    const y = doc.y;
    doc.text(`${l.quantite} × ${l.plat?.nom || 'Plat'}`, 14, y, { width: 130 });
    doc.text(da(l.quantite * l.prixUnitaireCentimes), 144, y, { width: 68, align: 'right' });
  }
  doc.moveDown(0.5).moveTo(14, doc.y).lineTo(212, doc.y).stroke().moveDown(0.5);
  const ligne = (label, valeur, gras) => {
    const y = doc.y;
    doc.fontSize(gras ? 10 : 8).text(label, 14, y, { width: 120 });
    doc.text(valeur, 134, y, { width: 78, align: 'right' });
  };
  ligne('Sous-total', da(vente.sousTotalCentimes));
  if (vente.remiseCentimes > 0) ligne('Remise', `- ${da(vente.remiseCentimes)}`);
  ligne('TOTAL', da(vente.totalCentimes), true);
  doc
    .fontSize(8)
    .moveDown(0.5)
    .text(`Payé par : ${PAIEMENTS[vente.moyenPaiement] || vente.moyenPaiement}`, 14);
  doc.moveDown(1).text('Merci de votre visite !', { align: 'center' });
  doc.end();
}

module.exports = { ecrireTicket };
