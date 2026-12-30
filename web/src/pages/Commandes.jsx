import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { enCentimes, formatDA, formatDate, formatQte } from '../format.js';

const LIGNE_VIDE = { produitId: '', quantite: '', prix: '' };
const STATUTS = { BROUILLON: 'À valider', VALIDE: 'Validé, en attente de livraison', RECU: 'Reçu' };
const ETAPES = {
  BROUILLON: 'Brouillon',
  VALIDE: 'Validé par le gérant',
  RECU: 'Reçu, stock mis à jour',
};

export default function Commandes({ session }) {
  const { token, user } = session;
  const estGerant = ['GERANT', 'ADMIN'].includes(user.role);
  const [bons, setBons] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [produits, setProduits] = useState([]);
  const [fournisseurId, setFournisseurId] = useState('');
  const [lignes, setLignes] = useState([LIGNE_VIDE]);
  const [recues, setRecues] = useState({});
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  async function charger() {
    try {
      const [b, f, p] = await Promise.all([
        api('/api/commandes', { token }),
        api('/api/fournisseurs', { token }),
        api('/api/produits', { token }),
      ]);
      setBons(b);
      setFournisseurs(f);
      setProduits(p);
    } catch (err) {
      setErreur(err.message);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function action(appel, succes) {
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

  function changerLigne(i, nom, valeur) {
    const copie = lignes.map((l, j) => (j === i ? { ...l, [nom]: valeur } : l));
    if (nom === 'produitId') {
      const p = produits.find((x) => String(x.id) === valeur);
      if (p && !copie[i].prix) copie[i].prix = String(p.prixCentimes / 100);
    }
    setLignes(copie);
  }

  async function creer(e) {
    e.preventDefault();
    const body = {
      fournisseurId,
      lignes: lignes.map((l) => ({
        produitId: l.produitId,
        quantite: Number(String(l.quantite).replace(',', '.')),
        prixCentimes: enCentimes(l.prix || 0),
      })),
    };
    const ok = await action(
      () => api('/api/commandes', { method: 'POST', token, body: JSON.stringify(body) }),
      'Bon de commande créé. Il doit être validé par le gérant.',
    );
    if (ok) {
      setFournisseurId('');
      setLignes([LIGNE_VIDE]);
    }
  }

  const valider = (bon) =>
    action(
      () => api(`/api/commandes/${bon.id}/valider`, { method: 'POST', token }),
      `Bon n°${bon.id} validé.`,
    );

  const receptionner = (bon) => {
    const body = {
      lignes: bon.lignes.map((l) => ({
        ligneId: l.id,
        quantiteRecue: Number(String(recues[l.id] ?? l.quantite).replace(',', '.')),
      })),
    };
    return action(
      () =>
        api(`/api/commandes/${bon.id}/reception`, {
          method: 'POST',
          token,
          body: JSON.stringify(body),
        }),
      `Bon n°${bon.id} réceptionné : le stock est à jour.`,
    );
  };

  return (
    <section>
      <h2>Bons de commande</h2>
      <p className="sub">
        Un bon passe par trois étapes : brouillon, validation par le gérant, puis réception qui
        augmente le stock.
      </p>

      <form className="fiche" onSubmit={creer}>
        <h3>Nouveau bon de commande</h3>
        <label>
          Fournisseur
          <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} required>
            <option value="">Choisir…</option>
            {fournisseurs.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nom}
              </option>
            ))}
          </select>
        </label>
        {lignes.map((l, i) => (
          <div className="grille ligne" key={i}>
            <label>
              Produit
              <select
                value={l.produitId}
                onChange={(e) => changerLigne(i, 'produitId', e.target.value)}
                required
              >
                <option value="">Choisir…</option>
                {produits.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantité
              <input
                value={l.quantite}
                onChange={(e) => changerLigne(i, 'quantite', e.target.value)}
                inputMode="decimal"
                required
              />
            </label>
            <label>
              Prix par unité (DA)
              <input
                value={l.prix}
                onChange={(e) => changerLigne(i, 'prix', e.target.value)}
                inputMode="decimal"
                required
              />
            </label>
          </div>
        ))}
        <div className="actions">
          <button
            type="button"
            className="ghost"
            onClick={() => setLignes([...lignes, LIGNE_VIDE])}
          >
            + Ajouter une ligne
          </button>
          <button type="submit">Créer le bon</button>
        </div>
      </form>

      {erreur && (
        <p className="error" role="alert">
          {erreur}
        </p>
      )}
      {message && <p className="ok">{message}</p>}

      {bons.length === 0 && <p className="sub">Aucun bon de commande pour l’instant.</p>}
      {bons.map((bon) => (
        <div className="fiche" key={bon.id}>
          <div className="bon-entete">
            <div>
              <h3>
                Bon n°{bon.id}, {bon.fournisseur?.nom}
              </h3>
              <p className="sub">
                Créé le {formatDate(bon.createdAt)}
                {bon.recuLe ? `, reçu le ${formatDate(bon.recuLe)}` : ''}
              </p>
            </div>
            <strong className="montant">{formatDA(bon.totalCentimes)}</strong>
          </div>
          <ol className="etapes" aria-label={`Statut : ${STATUTS[bon.statut] || bon.statut}`}>
            {['BROUILLON', 'VALIDE', 'RECU'].map((etape, i, liste) => {
              const actuel = liste.indexOf(bon.statut);
              return (
                <li
                  key={etape}
                  className={i < actuel ? 'fait' : i === actuel ? 'en-cours' : ''}
                  aria-current={i === actuel ? 'step' : undefined}
                >
                  <span>{i + 1}</span>
                  {ETAPES[etape]}
                </li>
              );
            })}
          </ol>
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th>Commandé</th>
                <th>Prix par unité</th>
                <th>{bon.statut === 'VALIDE' ? 'Quantité reçue' : 'Reçu'}</th>
              </tr>
            </thead>
            <tbody>
              {bon.lignes.map((l) => (
                <tr key={l.id}>
                  <td>{l.produit?.nom}</td>
                  <td>{formatQte(l.quantite, l.produit?.unite)}</td>
                  <td>{formatDA(l.prixCentimes)}</td>
                  <td>
                    {bon.statut === 'VALIDE' ? (
                      <input
                        className="petit"
                        value={recues[l.id] ?? l.quantite}
                        onChange={(e) => setRecues({ ...recues, [l.id]: e.target.value })}
                        inputMode="decimal"
                        aria-label={`Quantité reçue de ${l.produit?.nom}`}
                      />
                    ) : l.quantiteRecue != null ? (
                      formatQte(l.quantiteRecue, l.produit?.unite)
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="actions">
            {bon.statut === 'BROUILLON' && estGerant && (
              <button onClick={() => valider(bon)}>Valider le bon</button>
            )}
            {bon.statut === 'BROUILLON' && !estGerant && (
              <p className="sub">En attente de validation par le gérant.</p>
            )}
            {bon.statut === 'VALIDE' && (
              <button onClick={() => receptionner(bon)}>Confirmer la réception</button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
