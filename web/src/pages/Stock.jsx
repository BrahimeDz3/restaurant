import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  History,
  Package,
  PackageX,
  Plus,
  TimerReset,
  Trash,
  Wallet,
} from 'lucide-react';
import { api } from '../api.js';
import { UNITES, enCentimes, formatDA, formatDate, formatQte } from '../format.js';
import {
  Chargement,
  EntetePage,
  EtatVide,
  Filtres,
  Panneau,
  Recherche,
  normaliser,
  useNotifier,
} from '../ui.jsx';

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
const LIBELLES_MVT = {
  ENTREE: ['Entrée', ArrowDownLeft, 'entree'],
  SORTIE: ['Vente', ArrowUpRight, 'sortie'],
  PERTE: ['Perte', Trash, 'perte'],
  INVENTAIRE: ['Inventaire', ClipboardCheck, 'inventaire'],
};

export default function Stock({ session }) {
  const { token, user } = session;
  const estChef = user.role === 'CHEF';
  const notifier = useNotifier();
  const [produits, setProduits] = useState(null);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [form, setForm] = useState(PRODUIT_VIDE);
  const [mvt, setMvt] = useState(MVT_VIDE);
  const [panneau, setPanneau] = useState(null); // 'produit', 'mouvement' ou un produit (historique)
  const [historique, setHistorique] = useState([]);
  const [filtre, setFiltre] = useState('tous');
  const [recherche, setRecherche] = useState('');
  const [erreur, setErreur] = useState('');

  async function charger() {
    try {
      setProduits(await api('/api/produits', { token }));
      if (!estChef) setFournisseurs(await api('/api/fournisseurs', { token }));
    } catch (err) {
      notifier(err.message, 'erreur');
      setProduits([]);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrir(type, produit) {
    setErreur('');
    if (type === 'produit') setForm(PRODUIT_VIDE);
    if (type === 'mouvement') setMvt({ ...MVT_VIDE, produitId: produit ? String(produit.id) : '' });
    setPanneau(type);
  }

  async function voirHistorique(p) {
    setHistorique(null);
    setPanneau(p);
    try {
      setHistorique(await api(`/api/stock/mouvements?produitId=${p.id}`, { token }));
    } catch (err) {
      setHistorique([]);
      notifier(err.message, 'erreur');
    }
  }

  async function envoyer(appel, succes) {
    setErreur('');
    try {
      await appel();
      notifier(succes);
      setPanneau(null);
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  function ajouterProduit(e) {
    e.preventDefault();
    const body = {
      nom: form.nom,
      unite: form.unite,
      prixCentimes: enCentimes(form.prix || 0),
      seuil: Number(String(form.seuil || 0).replace(',', '.')),
      datePeremption: form.datePeremption || undefined,
      fournisseurId: form.fournisseurId || undefined,
    };
    envoyer(
      () => api('/api/produits', { method: 'POST', token, body: JSON.stringify(body) }),
      `${form.nom} ajouté au stock.`,
    );
  }

  function enregistrerMouvement(e) {
    e.preventDefault();
    const body = { ...mvt, quantite: Number(String(mvt.quantite).replace(',', '.')) };
    envoyer(
      () => api('/api/stock/mouvements', { method: 'POST', token, body: JSON.stringify(body) }),
      mvt.type === 'PERTE' ? 'Perte enregistrée.' : 'Mouvement enregistré.',
    );
  }

  const champ = (etat, setEtat, nom) => ({
    value: etat[nom],
    onChange: (e) => setEtat({ ...etat, [nom]: e.target.value }),
  });

  if (!produits) return <Chargement />;

  const types = estChef ? { PERTE: TYPES.PERTE } : TYPES;
  const ruptures = produits.filter((p) => p.alertes.rupture);
  const peremptions = produits.filter((p) => p.alertes.peremption);
  const valeur = produits.reduce((s, p) => s + Math.round(p.stock * p.prixCentimes), 0);
  const visibles = produits
    .filter((p) =>
      filtre === 'rupture'
        ? p.alertes.rupture
        : filtre === 'peremption'
          ? p.alertes.peremption
          : true,
    )
    .filter((p) => normaliser(p.nom).includes(normaliser(recherche)));
  const produitChoisi = produits.find((p) => String(p.id) === mvt.produitId);

  return (
    <section>
      <EntetePage
        titre="Stock"
        sousTitre="Les sorties sont faites automatiquement par la caisse à chaque vente."
      >
        <button className="ghost" onClick={() => ouvrir('mouvement')}>
          <Trash size={17} /> {estChef ? 'Déclarer une perte' : 'Perte ou inventaire'}
        </button>
        {!estChef && (
          <button onClick={() => ouvrir('produit')}>
            <Plus size={18} /> Ajouter un produit
          </button>
        )}
      </EntetePage>

      <div className="tuiles compactes">
        <div className="tuile">
          <p className="tuile-titre">
            <span className="icone">
              <Package size={18} strokeWidth={1.8} />
            </span>
            Produits suivis
          </p>
          <p className="tuile-valeur">{produits.length}</p>
        </div>
        <div className="tuile">
          <p className="tuile-titre">
            <span className="icone rouge">
              <PackageX size={18} strokeWidth={1.8} />
            </span>
            Sous le seuil
          </p>
          <p className="tuile-valeur">{ruptures.length}</p>
        </div>
        <div className="tuile">
          <p className="tuile-titre">
            <span className="icone jaune">
              <TimerReset size={18} strokeWidth={1.8} />
            </span>
            Péremption sous 3 jours
          </p>
          <p className="tuile-valeur">{peremptions.length}</p>
        </div>
        <div className="tuile">
          <p className="tuile-titre">
            <span className="icone">
              <Wallet size={18} strokeWidth={1.8} />
            </span>
            Valeur du stock
          </p>
          <p className="tuile-valeur">{formatDA(valeur)}</p>
        </div>
      </div>

      <div className="barre-outils">
        <Filtres
          label="Filtrer les produits"
          valeur={filtre}
          onChange={setFiltre}
          options={[
            ['tous', 'Tous', produits.length],
            ['rupture', 'Sous le seuil', ruptures.length],
            ['peremption', 'Péremption proche', peremptions.length],
          ]}
        />
        <Recherche valeur={recherche} onChange={setRecherche} placeholder="Rechercher un produit" />
      </div>

      {produits.length === 0 ? (
        <EtatVide
          Icone={Package}
          titre="Aucun produit en stock"
          texte="Ajoutez les ingrédients que vous achetez pour suivre leurs quantités."
        />
      ) : (
        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th>Stock</th>
              <th>Seuil</th>
              <th>Prix par unité</th>
              <th>Date limite</th>
              <th>Alerte</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 && (
              <tr>
                <td colSpan={7} className="vide">
                  Aucun produit ne correspond à ce filtre.
                </td>
              </tr>
            )}
            {visibles.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.nom}</strong>
                </td>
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
                  {p.alertes.rupture && <span className="badge danger">Sous le seuil</span>}
                  {p.alertes.peremption && <span className="badge alerte">Péremption proche</span>}
                  {!p.alertes.rupture && !p.alertes.peremption && (
                    <span className="badge calme">Normal</span>
                  )}
                </td>
                <td className="actions">
                  <button className="ghost" onClick={() => voirHistorique(p)}>
                    <History size={15} /> Historique
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Panneau
        ouvert={panneau === 'produit'}
        titre="Ajouter un produit"
        description="Un produit est un ingrédient acheté. Son stock augmente à chaque réception."
        onClose={() => setPanneau(null)}
        pied={
          <>
            <button type="button" className="ghost" onClick={() => setPanneau(null)}>
              Annuler
            </button>
            <button type="submit" form="form-produit">
              Ajouter le produit
            </button>
          </>
        }
      >
        <form id="form-produit" className="formulaire" onSubmit={ajouterProduit}>
          <label>
            Nom
            <input {...champ(form, setForm, 'nom')} required minLength={2} placeholder="Tomates" />
          </label>
          <div className="deux">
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
              <input
                {...champ(form, setForm, 'prix')}
                inputMode="decimal"
                required
                placeholder="0"
              />
            </label>
          </div>
          <div className="deux">
            <label>
              Seuil d’alerte
              <input {...champ(form, setForm, 'seuil')} inputMode="decimal" placeholder="0" />
            </label>
            <label>
              Date limite
              <input type="date" {...champ(form, setForm, 'datePeremption')} />
            </label>
          </div>
          <label>
            Fournisseur
            <select {...champ(form, setForm, 'fournisseurId')}>
              <option value="">Aucun</option>
              {fournisseurs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom}
                </option>
              ))}
            </select>
          </label>
          <p className="aide">
            Le seuil déclenche l’alerte « Sous le seuil » ; la date limite, l’alerte de péremption 3
            jours avant.
          </p>
          {erreur && (
            <p className="error" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Panneau>

      <Panneau
        ouvert={panneau === 'mouvement'}
        titre={estChef ? 'Déclarer une perte' : 'Perte ou inventaire'}
        description="Pour un inventaire, saisissez la quantité comptée : le stock est corrigé."
        onClose={() => setPanneau(null)}
        pied={
          <>
            <button type="button" className="ghost" onClick={() => setPanneau(null)}>
              Annuler
            </button>
            <button type="submit" form="form-mouvement">
              Enregistrer
            </button>
          </>
        }
      >
        <form id="form-mouvement" className="formulaire" onSubmit={enregistrerMouvement}>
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
          <div className="choix-type" role="radiogroup" aria-label="Type de mouvement">
            {Object.entries(types).map(([k, v]) => (
              <button
                type="button"
                key={k}
                role="radio"
                aria-checked={mvt.type === k}
                className={mvt.type === k ? 'choix actif' : 'choix'}
                onClick={() => setMvt({ ...mvt, type: k })}
              >
                {v}
              </button>
            ))}
          </div>
          <label>
            {mvt.type === 'INVENTAIRE' ? 'Quantité comptée' : 'Quantité'}
            {produitChoisi && ` (${UNITES[produitChoisi.unite]})`}
            <input {...champ(mvt, setMvt, 'quantite')} inputMode="decimal" required />
          </label>
          <label>
            Motif
            <input {...champ(mvt, setMvt, 'motif')} placeholder="Casse, péremption…" />
          </label>
          {erreur && (
            <p className="error" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Panneau>

      <Panneau
        ouvert={typeof panneau === 'object' && panneau !== null}
        titre={panneau?.nom ? `Historique : ${panneau.nom}` : 'Historique'}
        description={
          panneau?.nom ? `Stock actuel : ${formatQte(panneau.stock, panneau.unite)}` : undefined
        }
        onClose={() => setPanneau(null)}
      >
        {historique === null ? (
          <Chargement />
        ) : historique.length === 0 ? (
          <EtatVide titre="Aucun mouvement" texte="Ce produit n’a encore aucun mouvement." />
        ) : (
          <ol className="historique">
            {historique.map((m) => {
              const [nom, Icone, classe] = LIBELLES_MVT[m.type] || [m.type, History, ''];
              return (
                <li key={m.id}>
                  <span className={`pastille ${classe}`}>
                    <Icone size={15} />
                  </span>
                  <div>
                    <strong>
                      {nom} {m.quantite > 0 ? '+' : ''}
                      {formatQte(m.quantite, m.produit?.unite || panneau?.unite)}
                    </strong>
                    <small>
                      {new Date(m.createdAt).toLocaleString('fr-FR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                      {m.motif ? `, ${m.motif}` : ''}
                    </small>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Panneau>
    </section>
  );
}
