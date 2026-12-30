// Composants d'interface partagés par toutes les pages : en-tête, panneau latéral,
// fenêtre de confirmation, notifications, recherche, état vide.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Search, X } from 'lucide-react';

export function EntetePage({ titre, sousTitre, children }) {
  return (
    <div className="entete-page">
      <div>
        <h2>{titre}</h2>
        {sousTitre && <p className="sub">{sousTitre}</p>}
      </div>
      {children && <div className="entete-actions">{children}</div>}
    </div>
  );
}

// Ferme avec Échap et place le curseur dans le premier champ à l'ouverture.
function useFenetre(ouvert, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ouvert) return undefined;
    const avant = document.activeElement;
    const premier = ref.current?.querySelector('input, select, textarea, button:not(.fermer)');
    premier?.focus();
    const touche = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', touche);
    document.body.classList.add('sans-defilement');
    return () => {
      document.removeEventListener('keydown', touche);
      document.body.classList.remove('sans-defilement');
      avant?.focus?.();
    };
  }, [ouvert]);
  return ref;
}

/** Panneau qui glisse depuis la droite, pour les formulaires d'ajout et de modification. */
export function Panneau({ ouvert, titre, description, onClose, children, pied }) {
  const ref = useFenetre(ouvert, onClose);
  if (!ouvert) return null;
  return (
    <div className="voile" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="panneau" role="dialog" aria-modal="true" aria-label={titre} ref={ref}>
        <header>
          <div>
            <h3>{titre}</h3>
            {description && <p>{description}</p>}
          </div>
          <button className="icone-seule fermer" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </header>
        <div className="panneau-corps">{children}</div>
        {pied && <footer>{pied}</footer>}
      </aside>
    </div>
  );
}

/** Petite fenêtre centrée : confirmation, résultat d'une action. */
export function Fenetre({ ouvert, titre, onClose, children, actions, ton }) {
  const ref = useFenetre(ouvert, onClose);
  if (!ouvert) return null;
  return (
    <div className="voile centre" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`fenetre ${ton || ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        ref={ref}
      >
        <h3>{titre}</h3>
        <div className="fenetre-corps">{children}</div>
        {actions && <div className="fenetre-actions">{actions}</div>}
      </div>
    </div>
  );
}

/** Demande de confirmation qui remplace window.confirm. */
export function useConfirmation() {
  const [demande, setDemande] = useState(null);
  const confirmer = (titre, texte, libelle = 'Confirmer') =>
    new Promise((resolve) => setDemande({ titre, texte, libelle, resolve }));
  const fermer = (reponse) => {
    demande?.resolve(reponse);
    setDemande(null);
  };
  const element = (
    <Fenetre
      ouvert={!!demande}
      titre={demande?.titre}
      onClose={() => fermer(false)}
      ton="danger"
      actions={
        <>
          <button className="ghost" onClick={() => fermer(false)}>
            Annuler
          </button>
          <button className="rouge" onClick={() => fermer(true)}>
            {demande?.libelle}
          </button>
        </>
      }
    >
      <p>{demande?.texte}</p>
    </Fenetre>
  );
  return [confirmer, element];
}

const NotifContexte = createContext(() => {});

/** Notifications en bas à droite, qui disparaissent seules au bout de 4 secondes. */
export function Notifications({ children }) {
  const [liste, setListe] = useState([]);
  const notifier = useCallback((texte, type = 'ok') => {
    const id = Date.now() + Math.random();
    setListe((l) => [...l, { id, texte, type }]);
    setTimeout(() => setListe((l) => l.filter((n) => n.id !== id)), 4000);
  }, []);
  return (
    <NotifContexte.Provider value={notifier}>
      {children}
      <div className="notifications" role="status" aria-live="polite">
        {liste.map((n) => (
          <div key={n.id} className={`notification ${n.type}`}>
            {n.type === 'ok' ? <CircleCheck size={18} /> : <CircleAlert size={18} />}
            {n.texte}
          </div>
        ))}
      </div>
    </NotifContexte.Provider>
  );
}

export const useNotifier = () => useContext(NotifContexte);

export function Recherche({ valeur, onChange, placeholder }) {
  return (
    <label className="recherche">
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}

export function Filtres({ options, valeur, onChange, label }) {
  return (
    <div className="onglets" role="tablist" aria-label={label}>
      {options.map(([cle, nom, nombre]) => (
        <button
          key={cle}
          role="tab"
          aria-selected={valeur === cle}
          className={valeur === cle ? 'puce active' : 'puce'}
          onClick={() => onChange(cle)}
        >
          {nom}
          {nombre !== undefined && <span className="nombre">{nombre}</span>}
        </button>
      ))}
    </div>
  );
}

export function EtatVide({ Icone, titre, texte, children }) {
  return (
    <div className="etat-vide">
      {Icone && (
        <span className="icone">
          <Icone size={22} strokeWidth={1.8} />
        </span>
      )}
      <strong>{titre}</strong>
      {texte && <p>{texte}</p>}
      {children}
    </div>
  );
}

export function Chargement() {
  return (
    <div className="chargement" aria-label="Chargement">
      <span />
      <span />
      <span />
    </div>
  );
}

/** Texte de recherche simplifié : minuscules, sans accents. */
export const normaliser = (t) =>
  (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
