import { useEffect, useState } from 'react';
import { CheckCheck, ClipboardList, PackageCheck, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { enCentimes, formatDA, formatDate, formatQte } from '../format.js';
import { Chargement, EntetePage, EtatVide, Filtres, Panneau, useNotifier } from '../ui.jsx';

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
  const notifier = useNotifier();
  const [bons, setBons] = useState(null);
  const [panneau, setPanneau] = useState(false);
  const [filtre, setFiltre] = useState('tous');
  const [fournisseurs, setFournisseurs] = useState([]);
  const [produits, setProduits] = useState([]);
  const [fournisseurId, setFournisseurId] = useState('');
  const [lignes, setLignes] = useState([LIGNE_VIDE]);
  const [recues, setRecues] = useState({});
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
      notifier(err.message, 'erreur');
      setBons([]);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function action(appel, succes, dansPanneau = false) {
    setErreur('');
    try {
      await appel();
      notifier(succes);
      charger();
      return true;
    } catch (err) {
      if (dansPanneau) setErreur(err.message);
      else notifier(err.message, 'erreur');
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
      true,
    );
    if (ok) {
      setFournisseurId('');
      setLignes([LIGNE_VIDE]);
      setPanneau(false);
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

  if (!bons) return <Chargement />;

  const total = lignes.reduce(
    (t, l) => t + enCentimes(l.prix || 0) * (Number(String(l.quantite).replace(',', '.')) || 0),
    0,
  );
  const compte = (statut) => bons.filter((b) => b.statut === statut).length;
  const visibles = bons.filter((b) => filtre === 'tous' || b.statut === filtre);

  return (
    <section>
      <EntetePage
        titre="Bons de commande"
        sousTitre="Brouillon, validation par le gérant, puis réception qui augmente le stock."
      >
        <button onClick={() => setPanneau(true)}>
          <Plus size={18} /> Nouveau bon
        </button>
      </EntetePage>

      {bons.length > 0 && (
        <div className="barre-outils">
          <Filtres
            label="Filtrer par statut"
            valeur={filtre}
            onChange={setFiltre}
            options={[
              ['tous', 'Tous', bons.length],
              ['BROUILLON', 'À valider', compte('BROUILLON')],
              ['VALIDE', 'À réceptionner', compte('VALIDE')],
              ['RECU', 'Reçus', compte('RECU')],
            ]}
          />
        </div>
      )}

      {bons.length === 0 && (
        <EtatVide
          Icone={ClipboardList}
          titre="Aucun bon de commande"
          texte="Créez un bon pour commander des produits à un fournisseur."
        >
          <button onClick={() => setPanneau(true)}>
            <Plus size={18} /> Créer le premier bon
          </button>
        </EtatVide>
      )}
      {bons.length > 0 && visibles.length === 0 && (
        <EtatVide titre="Aucun bon dans cette catégorie" />
      )}

      <Panneau
        ouvert={panneau}
        titre="Nouveau bon de commande"
        description="Le prix proposé est le dernier prix d’achat du produit."
        onClose={() => setPanneau(false)}
        pied={
          <>
            <span className="total-panneau">
              Total <strong>{formatDA(total)}</strong>
            </span>
            <button type="submit" form="form-bon">
              Créer le bon
            </button>
          </>
        }
      >
        <form id="form-bon" className="formulaire" onSubmit={creer}>
          <label>
            Fournisseur
            <select
              value={fournisseurId}
              onChange={(e) => setFournisseurId(e.target.value)}
              required
            >
              <option value="">Choisir…</option>
              {fournisseurs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom}
                </option>
              ))}
            </select>
          </label>
          {lignes.map((l, i) => (
            <fieldset className="ligne-bon" key={i}>
              <legend>Ligne {i + 1}</legend>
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
              <div className="deux">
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
              {lignes.length > 1 && (
                <button
                  type="button"
                  className="lien-discret"
                  onClick={() => setLignes(lignes.filter((_, j) => j !== i))}
                >
                  <Trash2 size={14} /> Retirer la ligne
                </button>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => setLignes([...lignes, LIGNE_VIDE])}
          >
            <Plus size={16} /> Ajouter une ligne
          </button>
          {erreur && (
            <p className="error" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Panneau>

      {visibles.map((bon) => (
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
              <button onClick={() => valider(bon)}>
                <CheckCheck size={17} /> Valider le bon
              </button>
            )}
            {bon.statut === 'BROUILLON' && !estGerant && (
              <p className="sub">En attente de validation par le gérant.</p>
            )}
            {bon.statut === 'VALIDE' && (
              <button onClick={() => receptionner(bon)}>
                <PackageCheck size={17} /> Confirmer la réception
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
