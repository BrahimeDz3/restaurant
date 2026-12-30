import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Banknote, CreditCard, FileText, Minus, Plus, Trash2 } from 'lucide-react';
import { enCentimes, formatDA } from '../format.js';
import { imagePlat } from '../images.js';

export default function Caisse({ session }) {
  const { token, user } = session;
  const peutRemise = ['GERANT', 'ADMIN'].includes(user.role);
  const [plats, setPlats] = useState([]);
  const [ventes, setVentes] = useState([]);
  const [panier, setPanier] = useState({});
  const [paiement, setPaiement] = useState('ESPECES');
  const [remise, setRemise] = useState('');
  const [compte, setCompte] = useState('');
  const [cloture, setCloture] = useState(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [categorie, setCategorie] = useState('Tout');

  async function charger() {
    try {
      const [p, v] = await Promise.all([
        api('/api/plats', { token }),
        api('/api/caisse/ventes', { token }),
      ]);
      setPlats(p.filter((x) => x.actif));
      setVentes(v);
    } catch (err) {
      setErreur(err.message);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  const ajouter = (id, n = 1) => {
    const q = (panier[id] || 0) + n;
    const copie = { ...panier, [id]: q };
    if (q <= 0) delete copie[id];
    setPanier(copie);
  };
  const lignes = Object.entries(panier).map(([id, quantite]) => ({
    plat: plats.find((p) => p.id === Number(id)),
    quantite,
  }));
  const sousTotal = lignes.reduce((s, l) => s + (l.plat?.prixCentimes || 0) * l.quantite, 0);
  const remiseCentimes = peutRemise && remise ? enCentimes(remise) : 0;
  const totalJour = ventes.reduce((s, v) => s + v.totalCentimes, 0);

  async function encaisser() {
    setErreur('');
    setMessage('');
    try {
      const vente = await api('/api/caisse/ventes', {
        method: 'POST',
        token,
        body: JSON.stringify({
          lignes: lignes.map((l) => ({ platId: l.plat.id, quantite: l.quantite })),
          moyenPaiement: paiement,
          remiseCentimes,
        }),
      });
      setMessage(`Vente n°${vente.id} encaissée : ${formatDA(vente.totalCentimes)}.`);
      setPanier({});
      setRemise('');
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function ticket(id) {
    const res = await fetch(`/api/caisse/ventes/${id}/ticket`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return setErreur('Ticket indisponible');
    window.open(URL.createObjectURL(await res.blob()), '_blank');
  }

  async function cloturer(e) {
    e.preventDefault();
    setErreur('');
    try {
      const c = await api('/api/caisse/clotures', {
        method: 'POST',
        token,
        body: JSON.stringify({ totalCompteCentimes: enCentimes(compte || 0) }),
      });
      setCloture(c);
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  const categories = ['Tout', ...new Set(plats.map((p) => p.categorie))];
  const visibles = plats.filter((p) => categorie === 'Tout' || p.categorie === categorie);
  const nbArticles = lignes.reduce((s, l) => s + l.quantite, 0);

  return (
    <section>
      <div className="entete-page">
        <div>
          <h2>Caisse</h2>
          <p className="sub">
            Aujourd’hui : {ventes.length} vente(s), {formatDA(totalJour)}
          </p>
        </div>
      </div>

      <div className="caisse">
        <div>
          <div className="onglets" role="tablist" aria-label="Catégories">
            {categories.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={categorie === c}
                className={categorie === c ? 'puce active' : 'puce'}
                onClick={() => setCategorie(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="carte">
            {visibles.map((p) => (
              <button
                key={p.id}
                className={panier[p.id] ? 'plat choisi' : 'plat'}
                onClick={() => ajouter(p.id)}
                disabled={!p.disponible}
              >
                <span className="plat-image">
                  <img src={imagePlat(p)} alt="" loading="lazy" />
                  {panier[p.id] && <span className="compteur">{panier[p.id]}</span>}
                </span>
                <strong>{p.nom}</strong>
                <span className="prix">
                  {p.disponible ? formatDA(p.prixCentimes) : 'Indisponible : stock insuffisant'}
                </span>
              </button>
            ))}
          </div>
        </div>

        <aside className="ticket-caisse">
          <div className="ticket-entete">
            <h3>Commande</h3>
            {lignes.length > 0 && (
              <button className="lien-discret" onClick={() => setPanier({})}>
                <Trash2 size={15} /> Vider
              </button>
            )}
          </div>
          {lignes.length === 0 && (
            <p className="vide">Touchez un plat pour l’ajouter à la commande.</p>
          )}
          <div className="lignes">
            {lignes.map((l) => (
              <div className="ligne-panier" key={l.plat.id}>
                <img src={imagePlat(l.plat)} alt="" />
                <span className="nom">
                  {l.plat.nom}
                  <small>{formatDA(l.plat.prixCentimes)}</small>
                </span>
                <span className="qte">
                  <button
                    className="rond"
                    onClick={() => ajouter(l.plat.id, -1)}
                    aria-label={`Retirer un ${l.plat.nom}`}
                  >
                    <Minus size={14} />
                  </button>
                  <span>{l.quantite}</span>
                  <button
                    className="rond"
                    onClick={() => ajouter(l.plat.id)}
                    aria-label={`Ajouter un ${l.plat.nom}`}
                  >
                    <Plus size={14} />
                  </button>
                </span>
              </div>
            ))}
          </div>

          <div className="paiement" role="radiogroup" aria-label="Moyen de paiement">
            {[
              ['ESPECES', 'Espèces', Banknote],
              ['CARTE', 'Carte', CreditCard],
            ].map(([v, nom, Icone]) => (
              <button
                key={v}
                role="radio"
                aria-checked={paiement === v}
                className={paiement === v ? 'choix actif' : 'choix'}
                onClick={() => setPaiement(v)}
              >
                <Icone size={18} /> {nom}
              </button>
            ))}
          </div>
          {peutRemise && (
            <label>
              Remise accordée par le gérant (DA)
              <input
                value={remise}
                onChange={(e) => setRemise(e.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
            </label>
          )}
          <div className="total">
            <span>Total{nbArticles > 0 && <small> ({nbArticles} article(s))</small>}</span>
            <strong>{formatDA(Math.max(0, sousTotal - remiseCentimes))}</strong>
          </div>
          <button className="large" onClick={encaisser} disabled={lignes.length === 0}>
            Encaisser
          </button>
        </aside>
      </div>

      {erreur && (
        <p className="error" role="alert">
          {erreur}
        </p>
      )}
      {message && <p className="ok">{message}</p>}

      <h3 className="titre-section">Ventes du jour</h3>
      <table>
        <thead>
          <tr>
            <th>N°</th>
            <th>Heure</th>
            <th>Plats</th>
            <th>Paiement</th>
            <th>Total</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {ventes.length === 0 && (
            <tr>
              <td colSpan={6} className="vide">
                Aucune vente aujourd’hui pour l’instant.
              </td>
            </tr>
          )}
          {ventes.map((v) => (
            <tr key={v.id}>
              <td>{v.id}</td>
              <td>
                {new Date(v.createdAt).toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </td>
              <td>{v.lignes.map((l) => `${l.quantite} × ${l.plat?.nom}`).join(', ')}</td>
              <td>{v.moyenPaiement === 'CARTE' ? 'Carte' : 'Espèces'}</td>
              <td>{formatDA(v.totalCentimes)}</td>
              <td className="actions">
                <button className="ghost" onClick={() => ticket(v.id)}>
                  <FileText size={15} /> Ticket PDF
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <form className="fiche cloture" onSubmit={cloturer}>
        <h3>Clôture de caisse</h3>
        <p className="sub">
          Montant attendu : {formatDA(totalJour)}. Après la clôture, plus aucune vente n’est
          possible aujourd’hui.
        </p>
        <label>
          Montant compté dans la caisse (DA)
          <input
            value={compte}
            onChange={(e) => setCompte(e.target.value)}
            inputMode="decimal"
            required
          />
        </label>
        <div className="actions">
          <button type="submit">Clôturer la journée</button>
        </div>
        {cloture && (
          <p className={cloture.ecartCentimes === 0 ? 'ok' : 'error'}>
            Caisse clôturée : {cloture.nbVentes} vente(s), attendu{' '}
            {formatDA(cloture.totalAttenduCentimes)}, compté {formatDA(cloture.totalCompteCentimes)}
            , écart {formatDA(cloture.ecartCentimes)}.
          </p>
        )}
      </form>
    </section>
  );
}
