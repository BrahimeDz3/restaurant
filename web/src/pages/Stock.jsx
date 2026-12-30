import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { UNITES, enCentimes, formatDA, formatDate, formatQte } from '../format.js';

const PRODUIT_VIDE = {
  nom: '',
  unite: 'kg',
  prix: '',
  seuil: '',
  datePeremption: '',
  fournisseurId: '',
};
const MVT_VIDE = { produitId: '', type: 'PERTE', quantite: '', motif: '' };
const TYPES = {
  PERTE: 'Perte ou casse',
  INVENTAIRE: 'Inventaire (stock compté)',
  ENTREE: 'Entrée manuelle',
};

export default function Stock({ session }) {
  const { token, user } = session;
  const estChef = user.role === 'CHEF';
  const [produits, setProduits] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [form, setForm] = useState(PRODUIT_VIDE);
  const [mvt, setMvt] = useState(MVT_VIDE);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  async function charger() {
    try {
      setProduits(await api('/api/produits', { token }));
      if (!estChef) setFournisseurs(await api('/api/fournisseurs', { token }));
    } catch (err) {
      setErreur(err.message);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function envoyer(appel, succes) {
    setErreur('');
    setMessage('');
    try {
      await appel();
      setMessage(succes);
      charger();
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  }

  async function ajouterProduit(e) {
    e.preventDefault();
    const body = {
      nom: form.nom,
      unite: form.unite,
      prixCentimes: enCentimes(form.prix || 0),
      seuil: Number(String(form.seuil || 0).replace(',', '.')),
      datePeremption: form.datePeremption || undefined,
      fournisseurId: form.fournisseurId || undefined,
    };
    const ok = await envoyer(
      () => api('/api/produits', { method: 'POST', token, body: JSON.stringify(body) }),
      `${form.nom} ajouté.`,
    );
    if (ok) setForm(PRODUIT_VIDE);
  }

  async function enregistrerMouvement(e) {
    e.preventDefault();
    const body = { ...mvt, quantite: Number(String(mvt.quantite).replace(',', '.')) };
    const ok = await envoyer(
      () => api('/api/stock/mouvements', { method: 'POST', token, body: JSON.stringify(body) }),
      'Mouvement enregistré.',
    );
    if (ok) setMvt(MVT_VIDE);
  }

  const champ = (etat, setEtat, nom) => ({
    value: etat[nom],
    onChange: (e) => setEtat({ ...etat, [nom]: e.target.value }),
  });
  const types = estChef ? { PERTE: TYPES.PERTE } : TYPES;
  const enAlerte = produits.filter((p) => p.alertes.rupture || p.alertes.peremption).length;

  return (
    <section>
      <h2>Stock</h2>
      <p className="sub">
        {produits.length} produit(s), dont {enAlerte} en alerte
      </p>

      <div className="deux-colonnes">
        {!estChef && (
          <form className="fiche" onSubmit={ajouterProduit}>
            <h3>Ajouter un produit</h3>
            <div className="grille">
              <label>
                Nom
                <input {...champ(form, setForm, 'nom')} required minLength={2} />
              </label>
              <label>
                Unité
                <select {...champ(form, setForm, 'unite')}>
                  {Object.entries(UNITES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Prix par unité (DA)
                <input {...champ(form, setForm, 'prix')} inputMode="decimal" required />
              </label>
              <label>
                Seuil d’alerte
                <input {...champ(form, setForm, 'seuil')} inputMode="decimal" />
              </label>
              <label>
                Date limite
                <input type="date" {...champ(form, setForm, 'datePeremption')} />
              </label>
              <label>
                Fournisseur
                <select {...champ(form, setForm, 'fournisseurId')}>
                  <option value="">—</option>
                  {fournisseurs.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="actions">
              <button type="submit">Ajouter</button>
            </div>
          </form>
        )}

        <form className="fiche" onSubmit={enregistrerMouvement}>
          <h3>{estChef ? 'Déclarer une perte' : 'Mouvement de stock'}</h3>
          <div className="grille">
            <label>
              Produit
              <select {...champ(mvt, setMvt, 'produitId')} required>
                <option value="">Choisir…</option>
                {produits.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} ({formatQte(p.stock, p.unite)})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select {...champ(mvt, setMvt, 'type')}>
                {Object.entries(types).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantité
              <input {...champ(mvt, setMvt, 'quantite')} inputMode="decimal" required />
            </label>
            <label>
              Motif
              <input {...champ(mvt, setMvt, 'motif')} placeholder="Casse, péremption…" />
            </label>
          </div>
          <div className="actions">
            <button type="submit">Enregistrer</button>
          </div>
        </form>
      </div>

      {erreur && (
        <p className="error" role="alert">
          {erreur}
        </p>
      )}
      {message && <p className="ok">{message}</p>}

      <table>
        <thead>
          <tr>
            <th>Produit</th>
            <th>Stock</th>
            <th>Seuil</th>
            <th>Prix par unité</th>
            <th>Date limite</th>
            <th>Alerte</th>
          </tr>
        </thead>
        <tbody>
          {produits.map((p) => (
            <tr key={p.id}>
              <td>{p.nom}</td>
              <td>
                <span className="niveau">
                  {formatQte(p.stock, p.unite)}
                  <span
                    className={p.alertes.rupture ? 'niveau-barre bas' : 'niveau-barre'}
                    aria-hidden="true"
                  >
                    <span
                      style={{
                        width: `${Math.min(100, (p.stock / Math.max(p.seuil * 3, 0.001)) * 100)}%`,
                      }}
                    />
                  </span>
                </span>
              </td>
              <td>{formatQte(p.seuil, p.unite)}</td>
              <td>{formatDA(p.prixCentimes)}</td>
              <td>{formatDate(p.datePeremption)}</td>
              <td>
                {p.alertes.rupture && <span className="badge danger">Rupture</span>}
                {p.alertes.peremption && <span className="badge alerte">Péremption proche</span>}
                {!p.alertes.rupture && !p.alertes.peremption && '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
