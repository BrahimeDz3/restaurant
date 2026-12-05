import { useEffect, useState } from 'react';
import { api } from '../api.js';

const VIDE = { nom: '', telephone: '', email: '', adresse: '' };

export default function Fournisseurs({ session }) {
  const { token, user } = session;
  const [liste, setListe] = useState([]);
  const [form, setForm] = useState(VIDE);
  const [enEdition, setEnEdition] = useState(null); // id du fournisseur modifié, ou null
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const peutDesactiver = ['GERANT', 'ADMIN'].includes(user.role);

  async function charger() {
    try {
      setListe(await api('/api/fournisseurs', { token }));
    } catch (err) {
      setErreur(err.message);
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function modifier(f) {
    setEnEdition(f.id);
    setForm({
      nom: f.nom,
      telephone: f.telephone || '',
      email: f.email || '',
      adresse: f.adresse || '',
    });
    setErreur('');
    setMessage('');
  }

  function annuler() {
    setEnEdition(null);
    setForm(VIDE);
    setErreur('');
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setMessage('');
    try {
      await api(enEdition ? `/api/fournisseurs/${enEdition}` : '/api/fournisseurs', {
        method: enEdition ? 'PUT' : 'POST',
        token,
        body: JSON.stringify(form),
      });
      setMessage(enEdition ? 'Fournisseur modifié.' : 'Fournisseur ajouté.');
      annuler();
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function desactiver(f) {
    if (!window.confirm(`Désactiver « ${f.nom} » ? Il ne sera plus proposé dans les commandes.`)) {
      return;
    }
    try {
      await api(`/api/fournisseurs/${f.id}`, { method: 'DELETE', token });
      setMessage(`${f.nom} désactivé.`);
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
      <h2>Fournisseurs</h2>
      <p className="sub">{liste.length} fournisseur(s) actif(s)</p>

      <form className="fiche" onSubmit={enregistrer}>
        <h3>{enEdition ? 'Modifier le fournisseur' : 'Ajouter un fournisseur'}</h3>
        <div className="grille">
          <label>
            Nom
            <input {...champ('nom')} required minLength={2} />
          </label>
          <label>
            Téléphone
            <input {...champ('telephone')} placeholder="0550 12 34 56" />
          </label>
          <label>
            E-mail
            <input type="email" {...champ('email')} />
          </label>
          <label>
            Adresse
            <input {...champ('adresse')} />
          </label>
        </div>
        {erreur && (
          <p className="error" role="alert">
            {erreur}
          </p>
        )}
        <div className="actions">
          <button type="submit">{enEdition ? 'Enregistrer les modifications' : 'Ajouter'}</button>
          {enEdition && (
            <button type="button" className="ghost" onClick={annuler}>
              Annuler
            </button>
          )}
        </div>
      </form>

      {message && <p className="ok">{message}</p>}

      {liste.length === 0 ? (
        <p className="sub">
          Aucun fournisseur pour l’instant. Ajoutez le premier avec le formulaire.
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Téléphone</th>
              <th>E-mail</th>
              <th>Adresse</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {liste.map((f) => (
              <tr key={f.id}>
                <td>{f.nom}</td>
                <td>{f.telephone || '—'}</td>
                <td>{f.email || '—'}</td>
                <td>{f.adresse || '—'}</td>
                <td className="actions">
                  <button className="ghost" onClick={() => modifier(f)}>
                    Modifier
                  </button>
                  {peutDesactiver && (
                    <button className="ghost danger" onClick={() => desactiver(f)}>
                      Désactiver
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
