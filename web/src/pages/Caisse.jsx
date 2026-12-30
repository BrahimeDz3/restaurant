import { useEffect, useState } from 'react';
import { api } from '../api.js';
import {
  Banknote,
  CircleCheckBig,
  CreditCard,
  FileText,
  Lock,
  Minus,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { enCentimes, formatDA } from '../format.js';
import { imagePlat } from '../images.js';
import { EntetePage, Fenetre, useNotifier } from '../ui.jsx';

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
  const notifier = useNotifier();
  const [recu, setRecu] = useState('');
  const [venteFaite, setVenteFaite] = useState(null);
  const [fenetreCloture, setFenetreCloture] = useState(false);
  const [erreurCloture, setErreurCloture] = useState('');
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
      notifier(err.message, 'erreur');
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
      setVenteFaite({ ...vente, rendu: paiement === 'ESPECES' ? aRendre : null });
      setPanier({});
      setRemise('');
      setRecu('');
      charger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  async function ticket(id) {
    // L'onglet est ouvert tout de suite (sinon le navigateur le bloque), puis rempli avec le PDF.
    const onglet = window.open('', '_blank');
    const res = await fetch(`/api/caisse/ventes/${id}/ticket`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      onglet?.close();
      return notifier('Ticket indisponible', 'erreur');
    }
    const url = URL.createObjectURL(await res.blob());
    if (onglet) onglet.location.href = url;
    else window.location.href = url;
  }

  async function cloturer(e) {
    e.preventDefault();
    setErreurCloture('');
    try {
      const c = await api('/api/caisse/clotures', {
        method: 'POST',
        token,
        body: JSON.stringify({ totalCompteCentimes: enCentimes(compte || 0) }),
      });
      setCloture(c);
      setCompte('');
      charger();
    } catch (err) {
      setErreurCloture(err.message);
    }
  }

  const categories = ['Tout', ...new Set(plats.map((p) => p.categorie))];
  const visibles = plats.filter((p) => categorie === 'Tout' || p.categorie === categorie);
  const nbArticles = lignes.reduce((s, l) => s + l.quantite, 0);
  const total = Math.max(0, sousTotal - remiseCentimes);
  const recuCentimes = recu ? enCentimes(recu) : 0;
  const aRendre = recuCentimes - total;
  const ecart = compte === '' ? null : enCentimes(compte) - totalJour;

  return (
    <section>
      <EntetePage
        titre="Caisse"
        sousTitre={`Aujourd’hui : ${ventes.length} vente(s), ${formatDA(totalJour)}`}
      >
        <button
          className="ghost"
          onClick={() => {
            setCloture(null);
            setErreurCloture('');
            setFenetreCloture(true);
          }}
        >
          <Lock size={17} /> Clôturer la journée
        </button>
      </EntetePage>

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
          {paiement === 'ESPECES' && lignes.length > 0 && (
            <div className="monnaie">
              <label>
                Reçu du client (DA)
                <input
                  value={recu}
                  onChange={(e) => setRecu(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                />
              </label>
              <div className={recu && aRendre < 0 ? 'a-rendre manque' : 'a-rendre'}>
                <span>{recu && aRendre < 0 ? 'Il manque' : 'À rendre'}</span>
                <strong>{recu ? formatDA(Math.abs(aRendre)) : '—'}</strong>
              </div>
            </div>
          )}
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
            <strong>{formatDA(total)}</strong>
          </div>
          <button
            className="large"
            onClick={encaisser}
            disabled={lignes.length === 0 || Boolean(paiement === 'ESPECES' && recu && aRendre < 0)}
          >
            Encaisser {lignes.length > 0 && formatDA(total)}
          </button>
        </aside>
      </div>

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

      <Fenetre
        ouvert={!!venteFaite}
        titre="Vente encaissée"
        ton="succes"
        onClose={() => setVenteFaite(null)}
        actions={
          <>
            <button className="ghost" onClick={() => ticket(venteFaite.id)}>
              <Printer size={17} /> Imprimer le ticket
            </button>
            <button onClick={() => setVenteFaite(null)}>Nouvelle commande</button>
          </>
        }
      >
        {venteFaite && (
          <div className="recap-vente">
            <CircleCheckBig size={44} className="coche" aria-hidden="true" />
            <p>Vente n°{venteFaite.id}</p>
            <strong>{formatDA(venteFaite.totalCentimes)}</strong>
            {venteFaite.rendu > 0 && (
              <p className="rendu">À rendre : {formatDA(venteFaite.rendu)}</p>
            )}
          </div>
        )}
      </Fenetre>

      <Fenetre
        ouvert={fenetreCloture}
        titre={cloture ? 'Journée clôturée' : 'Clôturer la journée'}
        onClose={() => setFenetreCloture(false)}
        actions={
          cloture ? (
            <button onClick={() => setFenetreCloture(false)}>Fermer</button>
          ) : (
            <>
              <button className="ghost" onClick={() => setFenetreCloture(false)}>
                Annuler
              </button>
              <button type="submit" form="form-cloture">
                <Lock size={16} /> Clôturer
              </button>
            </>
          )
        }
      >
        {cloture ? (
          <dl className="recap-cloture">
            <div>
              <dt>Ventes</dt>
              <dd>{cloture.nbVentes}</dd>
            </div>
            <div>
              <dt>Attendu</dt>
              <dd>{formatDA(cloture.totalAttenduCentimes)}</dd>
            </div>
            <div>
              <dt>Compté</dt>
              <dd>{formatDA(cloture.totalCompteCentimes)}</dd>
            </div>
            <div className={cloture.ecartCentimes === 0 ? 'juste' : 'faux'}>
              <dt>Écart</dt>
              <dd>{formatDA(cloture.ecartCentimes)}</dd>
            </div>
          </dl>
        ) : (
          <form id="form-cloture" className="formulaire" onSubmit={cloturer}>
            <p>
              Montant attendu dans la caisse : <strong>{formatDA(totalJour)}</strong>. Après la
              clôture, plus aucune vente n’est possible aujourd’hui.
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
            {ecart !== null && (
              <p className={ecart === 0 ? 'ok' : 'error'}>
                {ecart === 0
                  ? 'La caisse est juste.'
                  : `Écart de ${formatDA(ecart)} par rapport au montant attendu.`}
              </p>
            )}
            {erreurCloture && (
              <p className="error" role="alert">
                {erreurCloture}
              </p>
            )}
          </form>
        )}
      </Fenetre>
    </section>
  );
}
