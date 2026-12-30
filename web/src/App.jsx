import { Suspense, lazy, useEffect, useState } from 'react';
import {
  ChefHat,
  ClipboardList,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Truck,
  X,
} from 'lucide-react';
import { api } from './api.js';
import { Notifications } from './ui.jsx';
import Fournisseurs from './pages/Fournisseurs.jsx';
import Stock from './pages/Stock.jsx';
import Commandes from './pages/Commandes.jsx';
import Recettes from './pages/Recettes.jsx';
import Caisse from './pages/Caisse.jsx';
import TableauDeBord from './pages/TableauDeBord.jsx';

// La scène 3D n'est chargée que sur la page de connexion (fichier séparé, chargé à la demande).
const Scene3D = lazy(() => import('./three/Scene3D.jsx'));

const ROLES = {
  ADMIN: 'Administrateur',
  GERANT: 'Gérant',
  ACHATS: 'Achats et stock',
  CHEF: 'Chef de cuisine',
  CAISSIER: 'Caisse',
};

// Écrans par rôle, dans l'ordre du menu.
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

// Nom affiché dans le menu → composant de la page, icône et description de la carte d'accueil.
const PAGES = {
  'Tableau de bord': {
    Page: TableauDeBord,
    Icone: LayoutDashboard,
    court: 'Bilan',
    texte: 'Chiffre d’affaires, marge et plats les plus vendus',
  },
  Caisse: {
    Page: Caisse,
    Icone: ReceiptText,
    court: 'Caisse',
    texte: 'Encaisser, imprimer le ticket, clôturer',
  },
  'Fiches recettes': {
    Page: Recettes,
    Icone: ChefHat,
    court: 'Recettes',
    texte: 'Ingrédients, coût de revient et prix de chaque plat',
  },
  Stock: {
    Page: Stock,
    Icone: Package,
    court: 'Stock',
    texte: 'Quantités, alertes, pertes et inventaire',
  },
  'Bons de commande': {
    Page: Commandes,
    Icone: ClipboardList,
    court: 'Achats',
    texte: 'Commander, valider, réceptionner',
  },
  Fournisseurs: {
    Page: Fournisseurs,
    Icone: Truck,
    court: 'Fournis.',
    texte: 'Le carnet d’adresses des achats',
  },
};

const COMPTES_DEMO = [
  ['Gérant', 'gerant@demo.dz'],
  ['Caisse', 'caisse@demo.dz'],
  ['Chef', 'chef@demo.dz'],
  ['Achats', 'achats@demo.dz'],
  ['Admin', 'admin@demo.dz'],
];

function Marque() {
  return (
    <span className="marque">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 21a12 12 0 0 1 24 0Z" fill="currentColor" />
        <rect x="2" y="23" width="28" height="3" rx="1.5" fill="currentColor" />
        <circle cx="16" cy="7" r="2.4" fill="var(--safran)" />
      </svg>
      <span className="marque-texte">Le Comptoir</span>
    </span>
  );
}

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

  function choisir(adresse) {
    setEmail(adresse);
    document.getElementById('mot-de-passe')?.focus();
  }

  return (
    <main className="login">
      <section className="login-scene">
        <Marque />
        <Suspense fallback={null}>
          <Scene3D />
        </Suspense>
        <div className="login-texte">
          <h1>La salle, la cuisine et les achats, au même comptoir.</h1>
          <p>
            Chaque vente retire les ingrédients du stock, chaque réception le remplit, et le gérant
            suit la marge au jour le jour.
          </p>
        </div>
      </section>

      <section className="login-formulaire">
        <form onSubmit={submit}>
          <h2>Connexion</h2>
          <p className="sub">Utilisez le compte de votre poste.</p>
          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
              autoFocus
            />
          </label>
          <label>
            Mot de passe
            <input
              id="mot-de-passe"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="large" disabled={loading}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
          <div className="comptes-demo">
            <p>Comptes de démonstration</p>
            <div>
              {COMPTES_DEMO.map(([nom, adresse]) => (
                <button
                  type="button"
                  key={adresse}
                  className={email === adresse ? 'puce active' : 'puce'}
                  onClick={() => choisir(adresse)}
                >
                  {nom}
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}

function Accueil({ session, ouvrir, health }) {
  const { user } = session;
  const heure = new Date().getHours();
  return (
    <section className="accueil">
      <h2>
        {heure < 18 ? 'Bonjour' : 'Bonsoir'} {user.nom.split(' ')[0]}
      </h2>
      <p className="sub">
        {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
      <div className="cartes-ecrans">
        {ECRANS[user.role].map((nom) => {
          const { Icone, texte } = PAGES[nom];
          return (
            <button key={nom} className="carte-ecran" onClick={() => ouvrir(nom)}>
              <span className="icone">
                <Icone size={22} strokeWidth={1.8} />
              </span>
              <strong>{nom}</strong>
              <span>{texte}</span>
            </button>
          );
        })}
      </div>
      <p className={`status ${health?.status === 'ok' ? 'up' : 'down'}`}>
        <span className="point" />
        {health
          ? health.status === 'ok'
            ? `Service opérationnel, version ${health.version}`
            : 'Service dégradé : base de données injoignable'
          : 'Vérification du service…'}
      </p>
    </section>
  );
}

function Application({ session, onLogout }) {
  const [health, setHealth] = useState(null);
  const [page, setPage] = useState(null);
  const [menuOuvert, setMenuOuvert] = useState(false);
  useEffect(() => {
    api('/health')
      .then(setHealth)
      .catch(() => setHealth({ status: 'down' }));
  }, []);
  const { user } = session;
  const Page = page ? PAGES[page].Page : null;
  const ouvrir = (nom) => {
    setPage(nom);
    setMenuOuvert(false);
    window.scrollTo(0, 0);
  };

  return (
    <div className={menuOuvert ? 'shell menu-ouvert' : 'shell'}>
      <aside className="barre-laterale">
        <div className="barre-haut">
          <Marque />
          <button
            className="icone-seule fermer-menu"
            onClick={() => setMenuOuvert(false)}
            aria-label="Fermer le menu"
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Écrans">
          <button
            className={page === null ? 'nav actif' : 'nav'}
            onClick={() => ouvrir(null)}
            aria-current={page === null ? 'page' : undefined}
          >
            <House size={20} strokeWidth={1.8} />
            <span className="libelle">Accueil</span>
          </button>
          {ECRANS[user.role].map((nom) => {
            const { Icone, court } = PAGES[nom];
            return (
              <button
                key={nom}
                className={page === nom ? 'nav actif' : 'nav'}
                onClick={() => ouvrir(nom)}
                aria-current={page === nom ? 'page' : undefined}
                title={nom}
              >
                <Icone size={20} strokeWidth={1.8} />
                <span className="libelle">
                  <span className="libelle-court">{court}</span>
                  <span className="libelle-long">{nom}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className="barre-bas">
          <span className="avatar" aria-hidden="true">
            {user.nom
              .split(' ')
              .map((m) => m[0])
              .slice(0, 2)
              .join('')}
          </span>
          <span className="qui">
            <strong>{user.nom}</strong>
            {ROLES[user.role]}
          </span>
          <button className="icone-seule" onClick={onLogout} aria-label="Se déconnecter">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="principal">
        <header className="barre-mobile">
          <button
            className="icone-seule"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu size={22} />
          </button>
          <Marque />
        </header>
        <main className="content">
          {Page ? (
            <Page session={session} />
          ) : (
            <Accueil session={session} ouvrir={ouvrir} health={health} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  return (
    <Notifications>
      {session ? (
        <Application session={session} onLogout={() => setSession(null)} />
      ) : (
        <Login onLogin={setSession} />
      )}
    </Notifications>
  );
}
