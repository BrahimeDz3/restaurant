import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { ChefHat, Pencil, Plus, Trash2 } from 'lucide-react';
import { UNITES, enCentimes, formatDA } from '../format.js';
import { imagePlat, teintePlat } from '../images.js';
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

const ING_VIDE = { produitId: '', quantite: '', unite: 'g' };
const PLAT_VIDE = { nom: '', categorie: 'Plats', prix: '', portions: '1' };

export default function Recettes({ session }) {
  const { token } = session;
  const notifier = useNotifier();
  const [plats, setPlats] = useState(null);
  const [panneau, setPanneau] = useState(false);
  const [categorie, setCategorie] = useState('Toutes');
  const [recherche, setRecherche] = useState('');
  const [produits, setProduits] = useState([]);
  const [form, setForm] = useState(PLAT_VIDE);
  const [ingredients, setIngredients] = useState([ING_VIDE]);
  const [enEdition, setEnEdition] = useState(null);
  const [erreur, setErreur] = useState('');

  async function charger() {
    try {
      const [p, pr] = await Promise.all([
        api('/api/plats', { token }),
        api('/api/produits', { token }),
      ]);
      setPlats(p);
      setProduits(pr);
    } catch (err) {
      notifier(err.message, 'erreur');
      setPlats([]);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function modifier(plat) {
    setEnEdition(plat.id);
    setForm({
      nom: plat.nom,
      categorie: plat.categorie,
      prix: String(plat.prixCentimes / 100),
      portions: String(plat.portions),
    });
    setIngredients(
      plat.ingredients.length
        ? plat.ingredients.map((i) => ({
            produitId: String(i.produitId),
            quantite: String(i.quantite),
            unite: i.unite,
          }))
        : [ING_VIDE],
    );
    setErreur('');
    setPanneau(true);
  }

  function nouveau() {
    annuler();
    setErreur('');
    setPanneau(true);
  }

  function annuler() {
    setEnEdition(null);
    setForm(PLAT_VIDE);
    setIngredients([ING_VIDE]);
  }

  const changerIng = (i, nom, v) =>
    setIngredients(ingredients.map((x, j) => (j === i ? { ...x, [nom]: v } : x)));

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const body = {
      nom: form.nom,
      categorie: form.categorie,
      prixCentimes: enCentimes(form.prix),
      portions: Number(form.portions) || 1,
      ingredients: ingredients
        .filter((i) => i.produitId)
        .map((i) => ({
          produitId: i.produitId,
          quantite: Number(String(i.quantite).replace(',', '.')),
          unite: i.unite,
        })),
    };
    try {
      await api(enEdition ? `/api/plats/${enEdition}` : '/api/plats', {
        method: enEdition ? 'PUT' : 'POST',
        token,
        body: JSON.stringify(body),
      });
      notifier(enEdition ? `Fiche de ${form.nom} modifiée.` : `${form.nom} ajouté à la carte.`);
      annuler();
      setPanneau(false);
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  const champ = (nom) => ({
    value: form[nom],
    onChange: (e) => setForm({ ...form, [nom]: e.target.value }),
  });

  if (!plats) return <Chargement />;

  const categories = [...new Set(plats.map((p) => p.categorie))];
  const visibles = plats
    .filter((p) => categorie === 'Toutes' || p.categorie === categorie)
    .filter((p) => normaliser(p.nom).includes(normaliser(recherche)));

  return (
    <section>
      <EntetePage
        titre="Fiches recettes et carte"
        sousTitre="Coût de revient calculé avec les derniers prix d’achat. Un plat devient indisponible s’il manque un ingrédient."
      >
        <button onClick={nouveau}>
          <Plus size={18} /> Nouveau plat
        </button>
      </EntetePage>

      {plats.length > 0 && (
        <div className="barre-outils">
          <Filtres
            label="Catégories"
            valeur={categorie}
            onChange={setCategorie}
            options={[
              ['Toutes', 'Toutes', plats.length],
              ...categories.map((c) => [c, c, plats.filter((p) => p.categorie === c).length]),
            ]}
          />
          <Recherche valeur={recherche} onChange={setRecherche} placeholder="Rechercher un plat" />
        </div>
      )}
      {plats.length === 0 && (
        <EtatVide
          Icone={ChefHat}
          titre="La carte est vide"
          texte="Créez un plat et sa fiche recette pour calculer son coût de revient."
        >
          <button onClick={nouveau}>
            <Plus size={18} /> Créer le premier plat
          </button>
        </EtatVide>
      )}

      <div className="cartes-plats">
        {visibles.map((p) => {
          const taux = p.marge?.tauxMarge ?? null;
          return (
            <article
              key={p.id}
              className={enEdition === p.id ? 'carte-plat edition' : 'carte-plat'}
            >
              <div className="carte-plat-image" style={{ background: teintePlat(p) }}>
                <img src={imagePlat(p)} alt="" loading="lazy" />
              </div>
              <div className="carte-plat-corps">
                <div className="carte-plat-titre">
                  <h3>{p.nom}</h3>
                  {!p.disponible && <span className="badge danger">Indisponible</span>}
                </div>
                <p className="categorie">
                  {p.categorie}, coût calculé pour{' '}
                  {p.portions > 1 ? `1 portion sur ${p.portions}` : '1 portion'}
                </p>
                <dl>
                  <div>
                    <dt>Prix</dt>
                    <dd>{formatDA(p.prixCentimes)}</dd>
                  </div>
                  <div>
                    <dt>Coût</dt>
                    <dd>
                      {p.coutCentimes === null ? 'Unités à revoir' : formatDA(p.coutCentimes)}
                    </dd>
                  </div>
                  <div>
                    <dt>Marge</dt>
                    <dd>{p.marge ? formatDA(p.marge.margeCentimes) : '—'}</dd>
                  </div>
                </dl>
                {taux !== null && (
                  <div
                    className="jauge"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={taux}
                    aria-label={`Taux de marge ${taux} %`}
                  >
                    <span style={{ width: `${Math.max(0, Math.min(100, taux))}%` }} />
                    <em>{taux} % de marge</em>
                  </div>
                )}
                <button className="ghost" onClick={() => modifier(p)}>
                  <Pencil size={15} /> Modifier la fiche
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <Panneau
        ouvert={panneau}
        titre={enEdition ? `Fiche recette : ${form.nom}` : 'Nouveau plat'}
        description="Indiquez les ingrédients d’une recette ; le coût par portion est calculé automatiquement."
        onClose={() => {
          setPanneau(false);
          annuler();
        }}
        pied={
          <>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setPanneau(false);
                annuler();
              }}
            >
              Annuler
            </button>
            <button type="submit" form="fiche-recette">
              {enEdition ? 'Enregistrer la fiche' : 'Ajouter à la carte'}
            </button>
          </>
        }
      >
        <form id="fiche-recette" className="formulaire" onSubmit={enregistrer}>
          <label>
            Nom
            <input {...champ('nom')} required minLength={2} placeholder="Couscous royal" />
          </label>
          <div className="deux">
            <label>
              Catégorie
              <select {...champ('categorie')}>
                {['Entrées', 'Plats', 'Accompagnements', 'Desserts', 'Boissons'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Prix de vente (DA)
              <input {...champ('prix')} inputMode="decimal" required placeholder="0" />
            </label>
          </div>
          <label>
            Nombre de portions de la recette
            <input {...champ('portions')} inputMode="numeric" />
          </label>
          <h4>Ingrédients</h4>
          {ingredients.map((ing, i) => (
            <fieldset className="ligne-bon" key={i}>
              <legend>Ingrédient {i + 1}</legend>
              <label>
                Produit
                <select
                  value={ing.produitId}
                  onChange={(e) => changerIng(i, 'produitId', e.target.value)}
                >
                  <option value="">Choisir…</option>
                  {produits.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom} ({UNITES[p.unite]})
                    </option>
                  ))}
                </select>
              </label>
              <div className="deux">
                <label>
                  Quantité
                  <input
                    value={ing.quantite}
                    onChange={(e) => changerIng(i, 'quantite', e.target.value)}
                    inputMode="decimal"
                  />
                </label>
                <label>
                  Unité
                  <select
                    value={ing.unite}
                    onChange={(e) => changerIng(i, 'unite', e.target.value)}
                  >
                    {Object.entries(UNITES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {ingredients.length > 1 && (
                <button
                  type="button"
                  className="lien-discret"
                  onClick={() => setIngredients(ingredients.filter((_, j) => j !== i))}
                >
                  <Trash2 size={14} /> Retirer
                </button>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => setIngredients([...ingredients, ING_VIDE])}
          >
            <Plus size={16} /> Ajouter un ingrédient
          </button>
          {erreur && (
            <p className="error" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Panneau>
    </section>
  );
}
