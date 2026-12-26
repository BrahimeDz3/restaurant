// Mise en forme commune à toutes les pages.

/** 125050 centimes -> "1 250,50 DA" */
export function formatDA(centimes) {
  const [e, d] = (Number(centimes || 0) / 100).toFixed(2).split('.');
  return `${e.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${d} DA`;
}

/** "12,5" ou "12.5" DA -> 1250 centimes */
export function enCentimes(texte) {
  return Math.round(Number(String(texte).replace(',', '.')) * 100);
}

export const UNITES = { g: 'g', kg: 'kg', ml: 'ml', cl: 'cl', l: 'l', piece: 'pièce' };

export function formatQte(q, unite) {
  return `${Number(q).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} ${UNITES[unite] || unite}`;
}

export function formatDate(d) {
  return d ? new Date(d).toLocaleDateString('fr-FR') : '—';
}
