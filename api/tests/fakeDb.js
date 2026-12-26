/**
 * Fausse base de données en mémoire, qui imite les appels Prisma utilisés par l'API.
 * Elle permet de tester les routes sans PostgreSQL : findMany, findUnique, create
 * (avec création imbriquée), update, count et $transaction.
 */
const RELATIONS = {
  bonCommande: { lignes: ['ligneCommande', 'bonId'] },
  plat: { ingredients: ['recetteIngredient', 'platId'] },
  vente: { lignes: ['ligneVente', 'venteId'] },
};
// Relations « appartient à » : nom de la relation -> [table, clé étrangère]
const BELONGS = {
  produit: { fournisseur: ['fournisseur', 'fournisseurId'] },
  mouvementStock: { produit: ['produit', 'produitId'] },
  bonCommande: { fournisseur: ['fournisseur', 'fournisseurId'] },
  ligneCommande: { produit: ['produit', 'produitId'] },
  recetteIngredient: { produit: ['produit', 'produitId'] },
  ligneVente: { plat: ['plat', 'platId'] },
};
const UNIQUES = {
  produit: ['nom'],
  fournisseur: ['nom'],
  plat: ['nom'],
  user: ['email'],
  cloture: ['jour'],
};
const DEFAUTS = {
  produit: {
    stock: 0,
    seuil: 0,
    actif: true,
    prixCentimes: 0,
    fournisseurId: null,
    datePeremption: null,
  },
  fournisseur: { actif: true },
  bonCommande: { statut: 'BROUILLON', valideParId: null, recuLe: null },
  plat: { actif: true, portions: 1 },
  vente: { remiseCentimes: 0, clotureId: null },
};

const erreur = (code) => Object.assign(new Error(code), { code });

function correspond(row, where = {}) {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(row[k]);
      if ('gte' in v || 'lt' in v || 'lte' in v) {
        const x = row[k] instanceof Date ? row[k].getTime() : row[k];
        const val = (d) => (d instanceof Date ? d.getTime() : d);
        if ('gte' in v && !(x >= val(v.gte))) return false;
        if ('lte' in v && !(x <= val(v.lte))) return false;
        if ('lt' in v && !(x < val(v.lt))) return false;
        return true;
      }
      return true;
    }
    return row[k] === v;
  });
}

function fakeDb(seed = {}) {
  const tables = {};
  const ids = {};
  const db = { $queryRaw: async () => [1] };

  const table = (name) => {
    tables[name] = tables[name] || [];
    ids[name] = ids[name] || 1;
    return tables[name];
  };

  function inserer(name, data) {
    const rows = table(name);
    const plain = {};
    const nested = [];
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && 'create' in v && RELATIONS[name]?.[k])
        nested.push([k, v.create]);
      else plain[k] = v;
    }
    for (const champ of UNIQUES[name] || []) {
      if (rows.some((r) => r[champ] === plain[champ])) throw erreur('P2002');
    }
    const row = { id: ids[name]++, ...(DEFAUTS[name] || {}), createdAt: new Date(), ...plain };
    rows.push(row);
    for (const [k, enfants] of nested) {
      const [enfant, cle] = RELATIONS[name][k];
      for (const e of [].concat(enfants)) inserer(enfant, { ...e, [cle]: row.id });
    }
    return row;
  }

  function avecInclude(name, row, include) {
    if (!row || !include) return row && { ...row };
    const out = { ...row };
    for (const [k, opt] of Object.entries(include)) {
      const sous = opt && typeof opt === 'object' ? opt.include : undefined;
      const rel = RELATIONS[name]?.[k];
      if (rel) {
        out[k] = table(rel[0])
          .filter((r) => r[rel[1]] === row.id)
          .map((r) => avecInclude(rel[0], r, sous));
      }
      const parent = BELONGS[name]?.[k];
      if (parent) {
        out[k] = avecInclude(
          parent[0],
          table(parent[0]).find((r) => r.id === row[parent[1]]) || null,
          sous,
        );
      }
    }
    return out;
  }

  const modele = (name) => ({
    findMany: async ({ where, include } = {}) =>
      table(name)
        .filter((r) => correspond(r, where))
        .map((r) => avecInclude(name, r, include)),
    findUnique: async ({ where, include }) =>
      avecInclude(
        name,
        table(name).find((r) => correspond(r, where)),
        include,
      ),
    findFirst: async ({ where, include } = {}) =>
      avecInclude(
        name,
        table(name).find((r) => correspond(r, where)),
        include,
      ),
    count: async ({ where } = {}) => table(name).filter((r) => correspond(r, where)).length,
    create: async ({ data, include }) => avecInclude(name, inserer(name, data), include),
    update: async ({ where, data, include }) => {
      const row = table(name).find((r) => correspond(r, where));
      if (!row) throw erreur('P2025');
      for (const champ of UNIQUES[name] || []) {
        if (data[champ] && table(name).some((r) => r !== row && r[champ] === data[champ]))
          throw erreur('P2002');
      }
      for (const [k, v] of Object.entries(data)) {
        const rel = RELATIONS[name]?.[k];
        if (rel && v && typeof v === 'object' && 'create' in v) {
          for (const e of [].concat(v.create)) inserer(rel[0], { ...e, [rel[1]]: row.id });
        } else {
          row[k] = v;
        }
      }
      return avecInclude(name, row, include);
    },
    deleteMany: async ({ where } = {}) => {
      const avant = table(name).length;
      tables[name] = table(name).filter((r) => !correspond(r, where));
      return { count: avant - tables[name].length };
    },
    updateMany: async ({ where, data }) => {
      const rows = table(name).filter((r) => correspond(r, where));
      rows.forEach((r) => Object.assign(r, data));
      return { count: rows.length };
    },
  });

  const proxy = new Proxy(db, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === '$transaction') return async (fn) => fn(proxy);
      if (prop === '_tables') return tables;
      if (typeof prop === 'string' && !prop.startsWith('$')) {
        target[prop] = modele(prop);
        return target[prop];
      }
      return undefined;
    },
  });

  for (const [name, rows] of Object.entries(seed)) rows.forEach((r) => inserer(name, r));
  return proxy;
}

module.exports = { fakeDb };
