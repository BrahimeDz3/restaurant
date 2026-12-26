import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { enCentimes, formatDA } from '../format.js';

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

  const categories = [...new Set(plats.map((p) => p.categorie))];

  return (
    <section>
      <h2>Caisse</h2>
      <p className="sub">
        Aujourd’hui : {ventes.length} vente(s), {formatDA(totalJour)}
      </p>

      <div className="caisse">
        <div>
          {categories.map((c) => (
            <div key={c}>
              <h3>{c}</h3>
              <div className="carte">
                {plats
                  .filter((p) => p.categorie === c)
                  .map((p) => (
                    <button
                      key={p.id}
                      className="plat"
                      onClick={() => ajouter(p.id)}
                      disabled={!p.disponible}
                    >
                      <strong>{p.nom}</strong>
                      <span>{p.disponible ? formatDA(p.prixCentimes) : 'Indisponible'}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="fiche ticket-caisse">
          <h3>Commande</h3>
          {lignes.length === 0 && <p className="sub">Touchez un plat pour l’ajouter.</p>}
          {lignes.map((l) => (
            <div className="ligne-panier" key={l.plat.id}>
              <span>{l.plat.nom}</span>
              <span className="qte">
                <button
                  className="ghost"
                  onClick={() => ajouter(l.plat.id, -1)}
                  aria-label={`Retirer un ${l.plat.nom}`}
                >
                  −
                </button>
                {l.quantite}
                <button
                  className="ghost"
                  onClick={() => ajouter(l.plat.id)}
                  aria-label={`Ajouter un ${l.plat.nom}`}
                >
                  +
                </button>
              </span>
              <span>{formatDA(l.plat.prixCentimes * l.quantite)}</span>
            </div>
          ))}
          <label>
            Paiement
            <select value={paiement} onChange={(e) => setPaiement(e.target.value)}>
              <option value="ESPECES">Espèces</option>
              <option value="CARTE">Carte bancaire</option>
            </select>
          </label>
          {peutRemise && (
            <label>
              Remise accordée par le gérant (DA)
              <input
                value={remise}
                onChange={(e) => setRemise(e.target.value)}
                inputMode="decimal"
              />
            </label>
          )}
          <p className="total">Total : {formatDA(Math.max(0, sousTotal - remiseCentimes))}</p>
          <button onClick={encaisser} disabled={lignes.length === 0}>
            Encaisser
          </button>
        </div>
      </div>

      {erreur && (
        <p className="error" role="alert">
          {erreur}
        </p>
      )}
      {message && <p className="ok">{message}</p>}

      <h3 style={{ marginTop: '1.5rem' }}>Ventes du jour</h3>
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
                  Ticket PDF
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <form className="fiche" onSubmit={cloturer} style={{ marginTop: '1.5rem' }}>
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
