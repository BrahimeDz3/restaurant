import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDA, formatQte } from '../format.js';

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const libelleJour = (j) =>
  `${JOURS[new Date(`${j}T12:00:00Z`).getUTCDay()]} ${j.slice(8, 10)}/${j.slice(5, 7)}`;

function Tuile({ titre, valeur, detail }) {
  return (
    <div className="tuile">
      <p className="tuile-titre">{titre}</p>
      <p className="tuile-valeur">{valeur}</p>
      {detail && <p className="tuile-detail">{detail}</p>}
    </div>
  );
}

// Chiffre d'affaires par jour : une seule série, une couleur, valeur au survol et au clavier.
function Barres({ parJour }) {
  const max = Math.max(...parJour.map((d) => d.caCentimes), 1);
  const meilleur = parJour.reduce((a, b) => (b.caCentimes > a.caCentimes ? b : a), parJour[0]);
  return (
    <figure className="graphique">
      <figcaption>Chiffre d’affaires par jour</figcaption>
      <div className="barres" role="list">
        {parJour.map((d) => {
          const texte = `${libelleJour(d.jour)} : ${formatDA(d.caCentimes)}, ${d.nbVentes} vente(s)`;
          return (
            <div className="colonne" key={d.jour} role="listitem" tabIndex={0} aria-label={texte}>
              <span className="infobulle">{texte}</span>
              <span className="valeur-barre">
                {d.jour === meilleur.jour && d.caCentimes > 0 ? formatDA(d.caCentimes) : ''}
              </span>
              <span
                className="barre"
                style={{ height: `${Math.max(2, (d.caCentimes / max) * 100)}%` }}
              />
              <span className="jour">{libelleJour(d.jour)}</span>
            </div>
          );
        })}
      </div>
      <details>
        <summary>Voir les chiffres sous forme de tableau</summary>
        <table>
          <thead>
            <tr>
              <th>Jour</th>
              <th>Ventes</th>
              <th>Chiffre d’affaires</th>
            </tr>
          </thead>
          <tbody>
            {parJour.map((d) => (
              <tr key={d.jour}>
                <td>{libelleJour(d.jour)}</td>
                <td>{d.nbVentes}</td>
                <td>{formatDA(d.caCentimes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export default function TableauDeBord({ session }) {
  const [stats, setStats] = useState(null);
  const [jours, setJours] = useState(7);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    api(`/api/stats?jours=${jours}`, { token: session.token })
      .then(setStats)
      .catch((err) => setErreur(err.message));
  }, [jours]);

  if (erreur) return <p className="error">{erreur}</p>;
  if (!stats) return <p className="sub">Chargement…</p>;

  return (
    <section>
      <div className="entete-page">
        <h2>Tableau de bord</h2>
        <label className="filtre">
          Période
          <select value={jours} onChange={(e) => setJours(Number(e.target.value))}>
            <option value={7}>7 derniers jours</option>
            <option value={14}>14 derniers jours</option>
            <option value={30}>30 derniers jours</option>
          </select>
        </label>
      </div>

      <div className="tuiles">
        <Tuile titre="Chiffre d’affaires" valeur={formatDA(stats.caCentimes)} />
        <Tuile titre="Ventes" valeur={stats.nbVentes} />
        <Tuile titre="Ticket moyen" valeur={formatDA(stats.ticketMoyenCentimes)} />
        <Tuile
          titre="Marge"
          valeur={formatDA(stats.margeCentimes)}
          detail={`${stats.tauxMarge} % du chiffre d’affaires`}
        />
      </div>

      <Barres parJour={stats.parJour} />

      <div className="deux-colonnes">
        <div className="fiche">
          <h3>Plats les plus vendus</h3>
          <table>
            <thead>
              <tr>
                <th>Plat</th>
                <th>Vendus</th>
                <th>Chiffre d’affaires</th>
                <th>Marge</th>
              </tr>
            </thead>
            <tbody>
              {stats.topPlats.map((p) => (
                <tr key={p.nom}>
                  <td>{p.nom}</td>
                  <td>{p.quantite}</td>
                  <td>{formatDA(p.caCentimes)}</td>
                  <td>{formatDA(p.margeCentimes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fiche">
          <h3>Alertes de stock</h3>
          {stats.alertes.length === 0 && <p className="sub">Aucune alerte.</p>}
          <ul className="alertes">
            {stats.alertes.map((a) => (
              <li key={a.nom}>
                <strong>{a.nom}</strong> — {formatQte(a.stock, a.unite)}
                {a.rupture && <span className="badge danger">Rupture</span>}
                {a.peremption && <span className="badge alerte">Péremption proche</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
