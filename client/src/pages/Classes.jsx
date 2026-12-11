import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiLayers } from 'react-icons/fi';
import { api } from '../api';

const niveaux = ['CP', 'CE1', 'CE2', 'CM1', 'CM2'];

// Formulaire vide (utilisé pour l'ajout)
const vide = { niveau: 'CP', section: 'A', capacite: 30, enseignant_id: '' };

export default function Classes() {
  const [classes, setClasses] = useState([]);
  const [enseignants, setEnseignants] = useState([]);
  const [form, setForm] = useState(vide);
  const [idModif, setIdModif] = useState(null);     // null = ajout, sinon = modification
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  // Charger la liste des classes
  async function charger() {
    try {
      setClasses(await api('/classes'));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  useEffect(() => {
    charger();
    api('/classes/enseignants').then(setEnseignants);
  }, []);

  // Ouvrir la fenêtre pour ajouter
  function ouvrirAjout() {
    setForm(vide);
    setIdModif(null);
    setModalOuverte(true);
  }

  // Ouvrir la fenêtre pour modifier (formulaire pré-rempli)
  function ouvrirModif(c) {
    setForm({
      niveau: c.niveau,
      section: c.section,
      capacite: c.capacite,
      enseignant_id: c.enseignant_id || ''
    });
    setIdModif(c.id);
    setModalOuverte(true);
  }

  // Mettre à jour un champ du formulaire
  function changer(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Enregistrer (ajout ou modification)
  async function enregistrer(e) {
    e.preventDefault();
    try {
      if (idModif) {
        await api('/classes/' + idModif, { method: 'PUT', body: form });
        setMessage({ type: 'succes', texte: 'Classe modifiée avec succès' });
      } else {
        await api('/classes', { method: 'POST', body: form });
        setMessage({ type: 'succes', texte: 'Classe ajoutée avec succès' });
      }
      setModalOuverte(false);
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  // Supprimer avec confirmation
  async function supprimer(c) {
    if (!window.confirm('Supprimer la classe ' + c.niveau + ' ' + c.section + ' ?')) return;
    try {
      await api('/classes/' + c.id, { method: 'DELETE' });
      setMessage({ type: 'succes', texte: 'Classe supprimée' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      {/* En-tête de la page */}
      <div className="entete-page">
        <div>
          <h1>Classes</h1>
          <p className="texte-gris">Gérez les classes de l'année scolaire</p>
        </div>
        <button className="btn btn-principal" onClick={ouvrirAjout}>
          <FiPlus /> Ajouter une classe
        </button>
      </div>

      {/* Message de succès ou d'erreur */}
      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      {/* Tableau */}
      <div className="carte">
        {classes.length === 0 ? (
          <div className="vide">
            <FiLayers />
            <p>Aucune classe pour le moment</p>
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Enseignant titulaire</th>
                <th>Élèves</th>
                <th>Année</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td><span className="badge">{c.niveau} {c.section}</span></td>
                  <td>{c.enseignant || <span className="texte-gris">Non affecté</span>}</td>
                  <td>{c.nb_eleves} / {c.capacite}</td>
                  <td>{c.annee_scolaire}</td>
                  <td>
                    <div className="actions">
                      <button className="btn-icone" title="Modifier" onClick={() => ouvrirModif(c)}>
                        <FiEdit2 />
                      </button>
                      <button className="btn-icone danger" title="Supprimer" onClick={() => supprimer(c)}>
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

      {/* Fenêtre (modale) du formulaire */}
      {modalOuverte && (
        <div className="modal-fond" onClick={() => setModalOuverte(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <div className="modal-entete">
              <h2>{idModif ? 'Modifier la classe' : 'Ajouter une classe'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}>
                <FiX />
              </button>
            </div>

            <div className="grille-form">
              <div className="champ">
                <label>Niveau *</label>
                <select name="niveau" value={form.niveau} onChange={changer}>
                  {niveaux.map((n) => <option key={n}>{n}</option>)}
                </select>
              </div>

              <div className="champ">
                <label>Section *</label>
                <input name="section" value={form.section} onChange={changer} required maxLength={10} />
              </div>

              <div className="champ">
                <label>Capacité maximale *</label>
                <input type="number" name="capacite" value={form.capacite} onChange={changer} min={1} max={60} required />
              </div>

              <div className="champ">
                <label>Enseignant titulaire</label>
                <select name="enseignant_id" value={form.enseignant_id} onChange={changer}>
                  <option value="">-- Aucun --</option>
                  {enseignants.map((e) => (
                    <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setModalOuverte(false)}>
                Annuler
              </button>
              <button className="btn btn-principal">
                {idModif ? 'Enregistrer' : 'Ajouter'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}