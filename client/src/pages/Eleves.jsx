import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiUsers, FiSearch } from 'react-icons/fi';
import { api } from '../api';

const vide = {
  nom: '', prenom: '', date_naissance: '', sexe: 'M', adresse: '',
  antecedents_medicaux: '', classe_id: '', parent_id: ''
};

// Calcule l'âge à partir de la date de naissance
function calculerAge(date) {
  const naissance = new Date(date);
  const diff = Date.now() - naissance.getTime();
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
}

export default function Eleves() {
  const [eleves, setEleves] = useState([]);
  const [options, setOptions] = useState({ classes: [], parents: [] });
  const [recherche, setRecherche] = useState('');
  const [form, setForm] = useState(vide);
  const [idModif, setIdModif] = useState(null);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    try {
      setEleves(await api('/eleves'));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  useEffect(() => {
    charger();
    api('/eleves/options').then(setOptions);
  }, []);

  function ouvrirAjout() {
    setForm(vide);
    setIdModif(null);
    setModalOuverte(true);
  }

  function ouvrirModif(e) {
    setForm({
      nom: e.nom, prenom: e.prenom, date_naissance: e.date_naissance, sexe: e.sexe || 'M',
      adresse: e.adresse || '', antecedents_medicaux: e.antecedents_medicaux || '',
      classe_id: e.classe_id || '', parent_id: e.parent_id || ''
    });
    setIdModif(e.id);
    setModalOuverte(true);
  }

  function changer(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function enregistrer(e) {
    e.preventDefault();
    try {
      if (idModif) {
        await api('/eleves/' + idModif, { method: 'PUT', body: form });
        setMessage({ type: 'succes', texte: 'Dossier élève modifié avec succès' });
      } else {
        await api('/eleves', { method: 'POST', body: form });
        setMessage({ type: 'succes', texte: 'Élève ajouté avec succès' });
      }
      setModalOuverte(false);
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(e) {
    if (!window.confirm('Supprimer le dossier de ' + e.prenom + ' ' + e.nom + ' ?')) return;
    try {
      await api('/eleves/' + e.id, { method: 'DELETE' });
      setMessage({ type: 'succes', texte: 'Élève supprimé' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  // Filtre de recherche (nom, prénom ou classe)
  const elevesFiltres = eleves.filter((e) =>
    (e.prenom + ' ' + e.nom + ' ' + (e.classe || '')).toLowerCase().includes(recherche.toLowerCase())
  );

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Élèves</h1>
          <p className="texte-gris">{eleves.length} élève(s) inscrit(s)</p>
        </div>
        <button className="btn btn-principal" onClick={ouvrirAjout}>
          <FiPlus /> Ajouter un élève
        </button>
      </div>

      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      <div className="carte">
        {/* Barre de recherche */}
        <div className="recherche">
          <FiSearch />
          <input
            placeholder="Rechercher un élève ou une classe..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        {elevesFiltres.length === 0 ? (
          <div className="vide">
            <FiUsers />
            <p>Aucun élève trouvé</p>
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Élève</th>
                <th>Âge</th>
                <th>Classe</th>
                <th>Parent / Tuteur</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {elevesFiltres.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div className="personne">
                      <div className={'avatar ' + (e.sexe === 'F' ? 'avatar-fille' : '')}>
                        {e.prenom[0]}{e.nom[0]}
                      </div>
                      <div>
                        <strong>{e.prenom} {e.nom}</strong>
                        <div className="texte-gris petit">Né(e) le {e.date_naissance.split('-').reverse().join('/')}</div>
                      </div>
                    </div>
                  </td>
                  <td>{calculerAge(e.date_naissance)} ans</td>
                  <td>{e.classe ? <span className="badge">{e.classe}</span> : <span className="etiquette etiquette-orange">Non affecté</span>}</td>
                  <td>
                    {e.parent || <span className="texte-gris">—</span>}
                    {e.tel_parent && <div className="texte-gris petit">{e.tel_parent}</div>}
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
          <form className="modal modal-large" onClick={(ev) => ev.stopPropagation()} onSubmit={enregistrer}>
            <div className="modal-entete">
              <h2>{idModif ? 'Modifier le dossier' : 'Ajouter un élève'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}>
                <FiX />
              </button>
            </div>

            <div className="grille-form">
              <div className="champ">
                <label>Prénom *</label>
                <input name="prenom" value={form.prenom} onChange={changer} required autoComplete="off" />
              </div>
              <div className="champ">
                <label>Nom *</label>
                <input name="nom" value={form.nom} onChange={changer} required autoComplete="off" />
              </div>
              <div className="champ">
                <label>Date de naissance *</label>
                <input type="date" name="date_naissance" value={form.date_naissance} onChange={changer} required />
              </div>
              <div className="champ">
                <label>Sexe</label>
                <select name="sexe" value={form.sexe} onChange={changer}>
                  <option value="M">Garçon</option>
                  <option value="F">Fille</option>
                </select>
              </div>
              <div className="champ">
                <label>Classe</label>
                <select name="classe_id" value={form.classe_id} onChange={changer}>
                  <option value="">-- Non affecté --</option>
                  {options.classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.niveau} {c.section}</option>
                  ))}
                </select>
              </div>
              <div className="champ">
                <label>Parent / Tuteur</label>
                <select name="parent_id" value={form.parent_id} onChange={changer}>
                  <option value="">-- Aucun --</option>
                  {options.parents.map((p) => (
                    <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>
                  ))}
                </select>
              </div>
              <div className="champ pleine-largeur">
                <label>Adresse</label>
                <input name="adresse" value={form.adresse} onChange={changer} autoComplete="off" />
              </div>
              <div className="champ pleine-largeur">
                <label>Antécédents médicaux</label>
                <textarea name="antecedents_medicaux" rows={2} value={form.antecedents_medicaux} onChange={changer}
                  placeholder="Allergies, maladies, traitements..." />
              </div>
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