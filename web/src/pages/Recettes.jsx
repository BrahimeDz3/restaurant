import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { UNITES, enCentimes, formatDA } from '../format.js';

const ING_VIDE = { produitId: '', quantite: '', unite: 'g' };
const PLAT_VIDE = { nom: '', categorie: 'Plats', prix: '', portions: '1' };

export default function Recettes({ session }) {
  const { token } = session;
  const [plats, setPlats] = useState([]);
  const [produits, setProduits] = useState([]);
  const [form, setForm] = useState(PLAT_VIDE);
  const [ingredients, setIngredients] = useState([ING_VIDE]);
  const [enEdition, setEnEdition] = useState(null);
  const [message, setMessage] = useState('');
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
      setErreur(err.message);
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
    setMessage('');
    setErreur('');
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
    setMessage('');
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
      setMessage(enEdition ? 'Fiche recette modifiée.' : 'Plat ajouté à la carte.');
      annuler();
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  const champ = (nom) => ({
    value: form[nom],
    onChange: (e) => setForm({ ...form, [nom]: e.target.value }),
  });

  return (
    <section>
      <h2>Fiches recettes et carte</h2>
      <p className="sub">
        Le coût de revient est calculé avec les derniers prix d’achat ; un plat devient indisponible
        s’il manque un ingrédient.
      </p>

      <table>
        <thead>
          <tr>
            <th>Plat</th>
            <th>Catégorie</th>
            <th>Prix de vente</th>
            <th>Coût d’une portion</th>
            <th>Marge</th>
            <th>Disponible</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {plats.map((p) => (
            <tr key={p.id}>
              <td>{p.nom}</td>
              <td>{p.categorie}</td>
              <td>{formatDA(p.prixCentimes)}</td>
              <td>{p.coutCentimes === null ? 'Unités à revoir' : formatDA(p.coutCentimes)}</td>
              <td>
                {p.marge ? `${formatDA(p.marge.margeCentimes)} (${p.marge.tauxMarge} %)` : '—'}
              </td>
              <td>{p.disponible ? 'Oui' : <span className="badge danger">Non</span>}</td>
              <td className="actions">
                <button className="ghost" onClick={() => modifier(p)}>
                  Modifier
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <form className="fiche" onSubmit={enregistrer} style={{ marginTop: '1.5rem' }}>
        <h3>{enEdition ? 'Modifier la fiche recette' : 'Nouveau plat'}</h3>
        <div className="grille">
          <label>
            Nom
            <input {...champ('nom')} required minLength={2} />
          </label>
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
            <input {...champ('prix')} inputMode="decimal" required />
          </label>
          <label>
            Nombre de portions
            <input {...champ('portions')} inputMode="numeric" />
          </label>
        </div>
        <h3 style={{ marginTop: '1rem' }}>Ingrédients</h3>
        {ingredients.map((ing, i) => (
          <div className="grille ligne" key={i}>
            <label>
              Produit
              <select
                value={ing.produitId}
                onChange={(e) => changerIng(i, 'produitId', e.target.value)}
              >
                <option value="">—</option>
                {produits.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} ({UNITES[p.unite]})
                  </option>
                ))}
              </select>
            </label>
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
              <select value={ing.unite} onChange={(e) => changerIng(i, 'unite', e.target.value)}>
                {Object.entries(UNITES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
        {erreur && (
          <p className="error" role="alert">
            {erreur}
          </p>
        )}
        <div className="actions">
          <button
            type="button"
            className="ghost"
            onClick={() => setIngredients([...ingredients, ING_VIDE])}
          >
            + Ingrédient
          </button>
          <button type="submit">{enEdition ? 'Enregistrer' : 'Ajouter à la carte'}</button>
          {enEdition && (
            <button type="button" className="ghost" onClick={annuler}>
              Annuler
            </button>
          )}
        </div>
      </form>
      {message && <p className="ok">{message}</p>}
    </section>
  );
}
