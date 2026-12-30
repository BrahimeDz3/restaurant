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
import { descriptionPlat, imagePlat, teintePlat } from '../images.js';
import { Fenetre, useNotifier } from '../ui.jsx';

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

  // Billets rapides : le montant juste, puis les montants ronds au-dessus du total
  const billets = [...new Set([1000, 5000].map((pas) => Math.ceil(total / 100 / pas) * pas))]
    .filter((v) => v * 100 > total)
    .slice(0, 2);
  const premierParCategorie = (c) => plats.find((p) => p.categorie === c);
  const dernieres = [...ventes]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3);
  const heure = new Date().getHours();

  return (
    <section className="vitrine">
      <div className="vitrine-entete">
        <div>
          <p className="sur-titre">
            {heure < 18 ? 'Bonjour' : 'Bonsoir'} {user.nom.split(' ')[0]},{' '}
            {heure < 16 ? 'service du midi' : 'service du soir'}
          </p>
          <h2>Que sert-on ?</h2>
        </div>
        <div className="vitrine-stats">
          <span className="pastille-stat">
            <span className="point" /> {ventes.length} vente(s)
          </span>
          <span className="pastille-stat sombre">{formatDA(totalJour)} encaissés</span>
          <button
            className="ghost"
            onClick={() => {
              setCloture(null);
              setErreurCloture('');
              setFenetreCloture(true);
            }}
          >
            <Lock size={16} /> Clôturer
          </button>
        </div>
      </div>

      <div className="caisse">
        <div>
          <div className="onglets-images" role="tablist" aria-label="Catégories">
            {categories.map((c) => {
              const exemple = c === 'Tout' ? null : premierParCategorie(c);
              return (
                <button
                  key={c}
                  role="tab"
                  aria-selected={categorie === c}
                  className={categorie === c ? 'onglet-image actif' : 'onglet-image'}
                  onClick={() => setCategorie(c)}
                >
                  {exemple ? (
                    <img
                      src={imagePlat(exemple)}
                      alt=""
                      style={{ background: teintePlat(exemple) }}
                    />
                  ) : (
                    <span className="nombre-rond">{plats.length}</span>
                  )}
                  {c}
                </button>
              );
            })}
          </div>

          <div className="vitrine-grille">
            {visibles.map((p) => (
              <button
                key={p.id}
                className={panier[p.id] ? 'carte-vitrine choisi' : 'carte-vitrine'}
                style={{ background: p.disponible ? teintePlat(p) : '#f1ece7' }}
                onClick={() => ajouter(p.id)}
                disabled={!p.disponible}
              >
                <img src={imagePlat(p)} alt="" loading="lazy" />
                {panier[p.id] && <span className="compteur">× {panier[p.id]}</span>}
                <span className="carte-vitrine-bas">
                  <span>
                    <strong>{p.nom}</strong>
                    <small>{p.disponible ? descriptionPlat(p) : 'Stock insuffisant'}</small>
                  </span>
                  <span className={p.disponible ? 'prix-pastille' : 'prix-pastille epuise'}>
                    {p.disponible ? formatDA(p.prixCentimes).replace(',00', '') : 'Épuisé'}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {dernieres.length > 0 && (
            <section className="dernieres-ventes" aria-label="Dernières ventes">
              <h3>Dernières ventes</h3>
              <div>
                {dernieres.map((v) => (
                  <div key={v.id} className="vente-mini">
                    <span>
                      <strong>
                        N°{v.id},{' '}
                        {new Date(v.createdAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </strong>
                      <small>
                        {v.moyenPaiement === 'CARTE' ? 'Carte' : 'Espèces'},{' '}
                        {formatDA(v.totalCentimes)}
                      </small>
                    </span>
                    <button className="lien-discret" onClick={() => ticket(v.id)}>
                      <FileText size={15} /> Ticket
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="ticket-vitrine" aria-label="Commande en cours">
          <header>
            <div>
              <h3>Commande</h3>
              <p>
                {nbArticles > 0
                  ? `${nbArticles} article(s) en cours`
                  : 'Touchez un plat pour commencer'}
              </p>
            </div>
            {lignes.length > 0 && (
              <button className="lien-clair" onClick={() => setPanier({})}>
                <Trash2 size={15} /> Vider
              </button>
            )}
          </header>
          <div className="ticket-corps">
            {lignes.length === 0 && (
              <p className="vide">La commande est vide. Choisissez un plat à gauche.</p>
            )}
            <div className="lignes">
              {lignes.map((l) => (
                <div className="ligne-panier" key={l.plat.id}>
                  <img src={imagePlat(l.plat)} alt="" style={{ background: teintePlat(l.plat) }} />
                  <span className="nom">
                    {l.plat.nom}
                    <small>
                      {l.quantite} × {formatDA(l.plat.prixCentimes)}
                    </small>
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
                      className="rond plein"
                      onClick={() => ajouter(l.plat.id)}
                      aria-label={`Ajouter un ${l.plat.nom}`}
                    >
                      <Plus size={14} />
                    </button>
                  </span>
                </div>
              ))}
            </div>

            <div className="segment" role="radiogroup" aria-label="Moyen de paiement">
              {[
                ['ESPECES', 'Espèces', Banknote],
                ['CARTE', 'Carte', CreditCard],
              ].map(([v, nom, Icone]) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={paiement === v}
                  className={paiement === v ? 'actif' : ''}
                  onClick={() => setPaiement(v)}
                >
                  <Icone size={17} /> {nom}
                </button>
              ))}
            </div>

            {paiement === 'ESPECES' && lignes.length > 0 && (
              <>
                <div className="billets">
                  <button
                    className={recuCentimes === total ? 'billet actif' : 'billet'}
                    onClick={() => setRecu(String(total / 100))}
                  >
                    Montant juste
                  </button>
                  {billets.map((b) => (
                    <button
                      key={b}
                      className={recuCentimes === b * 100 ? 'billet actif' : 'billet'}
                      onClick={() => setRecu(String(b))}
                    >
                      {b.toLocaleString('fr-FR')}
                    </button>
                  ))}
                </div>
                <label>
                  Autre montant reçu (DA)
                  <input
                    value={recu}
                    onChange={(e) => setRecu(e.target.value)}
                    inputMode="decimal"
                    placeholder="0"
                  />
                </label>
                <div className={recu && aRendre < 0 ? 'rendu-bloc manque' : 'rendu-bloc'}>
                  <span>{recu && aRendre < 0 ? 'Il manque' : 'À rendre au client'}</span>
                  <strong>{recu ? formatDA(Math.abs(aRendre)) : '—'}</strong>
                </div>
              </>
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
              <span>Total</span>
              <strong>{formatDA(total)}</strong>
            </div>
            <button
              className="large encaisser"
              onClick={encaisser}
              disabled={
                lignes.length === 0 || Boolean(paiement === 'ESPECES' && recu && aRendre < 0)
              }
            >
              Encaisser {lignes.length > 0 && formatDA(total)}
            </button>
          </div>
        </aside>
      </div>

      <details className="toutes-ventes">
        <summary>Voir toutes les ventes du jour ({ventes.length})</summary>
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
      </details>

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
