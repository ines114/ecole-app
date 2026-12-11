import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiBriefcase, FiMail, FiPhone } from 'react-icons/fi';
import { api } from '../api';

const vide = { nom: '', prenom: '', email: '', telephone: '', specialite: '', mot_de_passe: '', actif: true };

export default function Enseignants() {
  const [enseignants, setEnseignants] = useState([]);
  const [form, setForm] = useState(vide);
  const [idModif, setIdModif] = useState(null);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    try {
      setEnseignants(await api('/enseignants'));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrirAjout() {
    setForm(vide);
    setIdModif(null);
    setModalOuverte(true);
  }

  function ouvrirModif(e) {
    setForm({
      nom: e.nom, prenom: e.prenom, email: e.email,
      telephone: e.telephone || '', specialite: e.specialite || '',
      mot_de_passe: '', actif: e.actif
    });
    setIdModif(e.id);
    setModalOuverte(true);
  }

  function changer(e) {
    const valeur = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: valeur });
  }

  async function enregistrer(e) {
    e.preventDefault();
    try {
      if (idModif) {
        await api('/enseignants/' + idModif, { method: 'PUT', body: form });
        setMessage({ type: 'succes', texte: 'Enseignant modifié avec succès' });
      } else {
        await api('/enseignants', { method: 'POST', body: form });
        setMessage({ type: 'succes', texte: 'Enseignant ajouté. Il peut se connecter avec son email et son mot de passe.' });
      }
      setModalOuverte(false);
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(e) {
    if (!window.confirm('Supprimer l\'enseignant ' + e.prenom + ' ' + e.nom + ' ?')) return;
    try {
      await api('/enseignants/' + e.id, { method: 'DELETE' });
      setMessage({ type: 'succes', texte: 'Enseignant supprimé' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Enseignants</h1>
          <p className="texte-gris">Équipe pédagogique de l'école</p>
        </div>
        <button className="btn btn-principal" onClick={ouvrirAjout}>
          <FiPlus /> Ajouter un enseignant
        </button>
      </div>

      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      <div className="carte">
        {enseignants.length === 0 ? (
          <div className="vide">
            <FiBriefcase />
            <p>Aucun enseignant pour le moment</p>
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Enseignant</th>
                <th>Contact</th>
                <th>Spécialité</th>
                <th>Classes</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {enseignants.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div className="personne">
                      <div className="avatar">{e.prenom[0]}{e.nom[0]}</div>
                      <strong>{e.prenom} {e.nom}</strong>
                    </div>
                  </td>
                  <td>
                    <div className="contact"><FiMail /> {e.email}</div>
                    {e.telephone && <div className="contact"><FiPhone /> {e.telephone}</div>}
                  </td>
                  <td>{e.specialite || <span className="texte-gris">—</span>}</td>
                  <td>{e.classes || <span className="texte-gris">Aucune</span>}</td>
                  <td>
                    {e.actif
                      ? <span className="etiquette etiquette-vert">Actif</span>
                      : <span className="etiquette etiquette-rouge">Désactivé</span>}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn-icone" title="Modifier" onClick={() => ouvrirModif(e)}>
                        <FiEdit2 />
                      </button>
                      <button className="btn-icone danger" title="Supprimer" onClick={() => supprimer(e)}>
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOuverte && (
        <div className="modal-fond" onClick={() => setModalOuverte(false)}>
          <form className="modal" onClick={(ev) => ev.stopPropagation()} onSubmit={enregistrer}>
            <div className="modal-entete">
              <h2>{idModif ? 'Modifier l\'enseignant' : 'Ajouter un enseignant'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}>
                <FiX />
              </button>
            </div>

            <div className="grille-form">
              <div className="champ">
                <label>Prénom *</label>
                <input name="prenom" value={form.prenom} onChange={changer} required />
              </div>
              <div className="champ">
                <label>Nom *</label>
                <input name="nom" value={form.nom} onChange={changer} required />
              </div>
              <div className="champ">
                <label>Email *</label>
                <input type="email" name="email" value={form.email} onChange={changer} required />
              </div>
              <div className="champ">
                <label>Téléphone</label>
                <input name="telephone" value={form.telephone} onChange={changer} placeholder="ex : 98 123 456" />
              </div>
              <div className="champ">
                <label>Spécialité</label>
                <input name="specialite" value={form.specialite} onChange={changer} placeholder="ex : Mathématiques" />
              </div>

              {/* Mot de passe seulement à la création */}
              {!idModif && (
                <div className="champ">
                  <label>Mot de passe *</label>
                  <input type="password" name="mot_de_passe" value={form.mot_de_passe} onChange={changer} required minLength={6} />
                </div>
              )}

              {/* Activer / désactiver seulement en modification */}
              {idModif && (
                <label className="case">
                  <input type="checkbox" name="actif" checked={form.actif} onChange={changer} />
                  Compte actif
                </label>
              )}
            </div>

            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setModalOuverte(false)}>
                Annuler
              </button>
              <button className="btn btn-principal">{idModif ? 'Enregistrer' : 'Ajouter'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}