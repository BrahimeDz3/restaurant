import { useEffect, useState } from 'react';
import { Mail, MapPin, Pencil, Phone, Plus, PowerOff, Truck } from 'lucide-react';
import { api } from '../api.js';
import {
  EntetePage,
  EtatVide,
  Panneau,
  Recherche,
  normaliser,
  useConfirmation,
  useNotifier,
} from '../ui.jsx';

const VIDE = { nom: '', telephone: '', email: '', adresse: '' };
const initiales = (nom) =>
  nom
    .split(/\s+/)
    .filter((m) => m.length > 2 || /^[A-Z]/.test(m))
    .slice(0, 2)
    .map((m) => m[0].toUpperCase())
    .join('');

export default function Fournisseurs({ session }) {
  const { token, user } = session;
  const notifier = useNotifier();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const [liste, setListe] = useState([]);
  const [form, setForm] = useState(VIDE);
  const [panneau, setPanneau] = useState(null); // null, 'nouveau' ou l'id du fournisseur modifié
  const [recherche, setRecherche] = useState('');
  const [erreur, setErreur] = useState('');
  const peutDesactiver = ['GERANT', 'ADMIN'].includes(user.role);

  async function charger() {
    try {
      setListe(await api('/api/fournisseurs', { token }));
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrir(f) {
    setErreur('');
    setPanneau(f ? f.id : 'nouveau');
    setForm(
      f
        ? {
            nom: f.nom,
            telephone: f.telephone || '',
            email: f.email || '',
            adresse: f.adresse || '',
          }
        : VIDE,
    );
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const modification = panneau !== 'nouveau';
    try {
      await api(modification ? `/api/fournisseurs/${panneau}` : '/api/fournisseurs', {
        method: modification ? 'PUT' : 'POST',
        token,
        body: JSON.stringify(form),
      });
      notifier(modification ? `${form.nom} modifié.` : `${form.nom} ajouté.`);
      setPanneau(null);
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function desactiver(f) {
    const ok = await confirmer(
      `Désactiver ${f.nom} ?`,
      'Il ne sera plus proposé dans les nouveaux bons de commande. Ses anciens bons restent consultables.',
      'Désactiver',
    );
    if (!ok) return;
    try {
      await api(`/api/fournisseurs/${f.id}`, { method: 'DELETE', token });
      notifier(`${f.nom} désactivé.`);
      charger();
    } catch (err) {
      notifier(err.message, 'erreur');
    }
  }

  const champ = (nom) => ({
    value: form[nom],
    onChange: (e) => setForm({ ...form, [nom]: e.target.value }),
  });
  const visibles = liste.filter((f) =>
    normaliser(`${f.nom} ${f.telephone} ${f.email} ${f.adresse}`).includes(normaliser(recherche)),
  );

  return (
    <section>
      <EntetePage titre="Fournisseurs" sousTitre={`${liste.length} fournisseur(s) actif(s)`}>
        <button onClick={() => ouvrir(null)}>
          <Plus size={18} /> Ajouter un fournisseur
        </button>
      </EntetePage>

      {liste.length > 0 && (
        <div className="barre-outils">
          <Recherche
            valeur={recherche}
            onChange={setRecherche}
            placeholder="Rechercher un fournisseur"
          />
        </div>
      )}

      {liste.length === 0 ? (
        <EtatVide
          Icone={Truck}
          titre="Aucun fournisseur pour l’instant"
          texte="Ajoutez vos fournisseurs pour pouvoir leur passer des bons de commande."
        >
          <button onClick={() => ouvrir(null)}>
            <Plus size={18} /> Ajouter le premier fournisseur
          </button>
        </EtatVide>
      ) : visibles.length === 0 ? (
        <EtatVide
          titre="Aucun résultat"
          texte={`Aucun fournisseur ne correspond à « ${recherche} ».`}
        />
      ) : (
        <div className="cartes-fournisseurs">
          {visibles.map((f) => (
            <article key={f.id} className="carte-fournisseur">
              <div className="carte-fournisseur-tete">
                <span className="avatar grand" aria-hidden="true">
                  {initiales(f.nom) || f.nom[0]}
                </span>
                <h3>{f.nom}</h3>
              </div>
              <ul>
                <li>
                  <Phone size={16} aria-hidden="true" />
                  {f.telephone ? (
                    <a href={`tel:${f.telephone.replace(/\s/g, '')}`}>{f.telephone}</a>
                  ) : (
                    <span className="manquant">Pas de téléphone</span>
                  )}
                </li>
                <li>
                  <Mail size={16} aria-hidden="true" />
                  {f.email ? (
                    <a href={`mailto:${f.email}`}>{f.email}</a>
                  ) : (
                    <span className="manquant">Pas d’e-mail</span>
                  )}
                </li>
                <li>
                  <MapPin size={16} aria-hidden="true" />
                  {f.adresse || <span className="manquant">Pas d’adresse</span>}
                </li>
              </ul>
              <div className="actions">
                <button className="ghost" onClick={() => ouvrir(f)}>
                  <Pencil size={15} /> Modifier
                </button>
                {peutDesactiver && (
                  <button className="ghost danger" onClick={() => desactiver(f)}>
                    <PowerOff size={15} /> Désactiver
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Panneau
        ouvert={panneau !== null}
        titre={panneau === 'nouveau' ? 'Ajouter un fournisseur' : 'Modifier le fournisseur'}
        onClose={() => setPanneau(null)}
        pied={
          <>
            <button type="button" className="ghost" onClick={() => setPanneau(null)}>
              Annuler
            </button>
            <button type="submit" form="form-fournisseur">
              {panneau === 'nouveau' ? 'Ajouter' : 'Enregistrer'}
            </button>
          </>
        }
      >
        <form id="form-fournisseur" className="formulaire" onSubmit={enregistrer}>
          <label>
            Nom
            <input {...champ('nom')} required minLength={2} placeholder="Boucherie El Baraka" />
          </label>
          <label>
            Téléphone
            <input {...champ('telephone')} type="tel" placeholder="0550 12 34 56" />
          </label>
          <label>
            E-mail
            <input type="email" {...champ('email')} placeholder="contact@exemple.dz" />
          </label>
          <label>
            Adresse
            <input {...champ('adresse')} placeholder="Rue, ville" />
          </label>
          {erreur && (
            <p className="error" role="alert">
              {erreur}
            </p>
          )}
        </form>
      </Panneau>
      {fenetreConfirmation}
    </section>
  );
}
