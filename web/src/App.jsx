import { useEffect, useState } from 'react';
import { api } from './api.js';
import Fournisseurs from './pages/Fournisseurs.jsx';
import Stock from './pages/Stock.jsx';
import Commandes from './pages/Commandes.jsx';
import Recettes from './pages/Recettes.jsx';
import Caisse from './pages/Caisse.jsx';
import TableauDeBord from './pages/TableauDeBord.jsx';

const ROLES = {
  ADMIN: 'Administrateur',
  GERANT: 'Gérant',
  ACHATS: 'Achats et stock',
  CHEF: 'Chef de cuisine',
  CAISSIER: 'Caisse',
};

// Écrans prévus par rôle : chaque membre branche ici les pages de son module.
const ECRANS = {
  ADMIN: [
    'Tableau de bord',
    'Caisse',
    'Fiches recettes',
    'Stock',
    'Bons de commande',
    'Fournisseurs',
  ],
  GERANT: [
    'Tableau de bord',
    'Caisse',
    'Fiches recettes',
    'Stock',
    'Bons de commande',
    'Fournisseurs',
  ],
  ACHATS: ['Stock', 'Bons de commande', 'Fournisseurs'],
  CHEF: ['Fiches recettes', 'Stock'],
  CAISSIER: ['Caisse'],
};

// Écrans déjà développés : le nom affiché dans le menu → le composant de la page.
const PAGES = {
  Fournisseurs,
  Stock,
  'Bons de commande': Commandes,
  'Fiches recettes': Recettes,
  Caisse,
  'Tableau de bord': TableauDeBord,
};

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      onLogin(
        await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <form className="ticket" onSubmit={submit}>
        <h1>Restaurant</h1>
        <p className="sub">Connectez-vous avec le compte de votre poste.</p>
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading}>
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </main>
  );
}

function Accueil({ session, onLogout }) {
  const [health, setHealth] = useState(null);
  const [page, setPage] = useState(null);
  useEffect(() => {
    api('/health')
      .then(setHealth)
      .catch(() => setHealth({ status: 'down' }));
  }, []);
  const { user } = session;
  const Page = page ? PAGES[page] : null;

  return (
    <div className="shell">
      <header>
        <button className="brand" onClick={() => setPage(null)}>
          Restaurant
        </button>
        <span className="who">
          {user.nom} — {ROLES[user.role]}
        </span>
        <button className="ghost" onClick={onLogout}>
          Se déconnecter
        </button>
      </header>
      <main className="content">
        {Page ? (
          <>
            <button className="retour" onClick={() => setPage(null)}>
              ← Accueil
            </button>
            <Page session={session} />
          </>
        ) : (
          <>
            <h2>Bonjour {user.nom.split(' ')[0]}</h2>
            <p className="sub">Vos écrans, selon votre rôle :</p>
            <ul className="ecrans">
              {ECRANS[user.role].map((e) =>
                PAGES[e] ? (
                  <li key={e}>
                    <button className="lien" onClick={() => setPage(e)}>
                      {e}
                    </button>
                  </li>
                ) : (
                  <li key={e} className="a-venir">
                    {e} <span>bientôt</span>
                  </li>
                ),
              )}
            </ul>
            <p className={`status ${health?.status === 'ok' ? 'up' : 'down'}`}>
              {health
                ? health.status === 'ok'
                  ? `Service opérationnel — version ${health.version}`
                  : 'Service dégradé : base de données injoignable'
                : 'Vérification du service…'}
            </p>
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  return session ? (
    <Accueil session={session} onLogout={() => setSession(null)} />
  ) : (
    <Login onLogin={setSession} />
  );
}
