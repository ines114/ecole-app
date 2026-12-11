import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiBook } from 'react-icons/fi';
import { api } from '../api';

const niveaux = ['CP', 'CE1', 'CE2', 'CM1', 'CM2'];
const vide = { nom: '', coefficient: 1, niveau: 'CP' };

export default function Matieres() {
  const [matieres, setMatieres] = useState([]);
  const [form, setForm] = useState(vide);
  const [idModif, setIdModif] = useState(null);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    try {
      setMatieres(await api('/matieres'));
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

  function ouvrirModif(m) {
    setForm({ nom: m.nom, coefficient: m.coefficient, niveau: m.niveau });
    setIdModif(m.id);
    setModalOuverte(true);
  }

  function changer(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function enregistrer(e) {
    e.preventDefault();
    try {
      if (idModif) {
        await api('/matieres/' + idModif, { method: 'PUT', body: form });
        setMessage({ type: 'succes', texte: 'Matière modifiée avec succès' });
      } else {
        await api('/matieres', { method: 'POST', body: form });
        setMessage({ type: 'succes', texte: 'Matière ajoutée avec succès' });
      }
      setModalOuverte(false);
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(m) {
    if (!window.confirm('Supprimer la matière ' + m.nom + ' ?')) return;
    try {
      await api('/matieres/' + m.id, { method: 'DELETE' });
      setMessage({ type: 'succes', texte: 'Matière supprimée' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Matières</h1>
          <p className="texte-gris">Matières enseignées et leurs coefficients</p>
        </div>
        <button className="btn btn-principal" onClick={ouvrirAjout}>
          <FiPlus /> Ajouter une matière
        </button>
      </div>

      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      <div className="carte">
        {matieres.length === 0 ? (
          <div className="vide">
            <FiBook />
            <p>Aucune matière pour le moment</p>
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Matière</th>
                <th>Niveau</th>
                <th>Coefficient</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {matieres.map((m) => (
                <tr key={m.id}>
                  <td><strong>{m.nom}</strong></td>
                  <td><span className="badge">{m.niveau}</span></td>
                  <td>{Number(m.coefficient)}</td>
                  <td>
                    <div className="actions">
                      <button className="btn-icone" title="Modifier" onClick={() => ouvrirModif(m)}>
                        <FiEdit2 />
                      </button>
                      <button className="btn-icone danger" title="Supprimer" onClick={() => supprimer(m)}>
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
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <div className="modal-entete">
              <h2>{idModif ? 'Modifier la matière' : 'Ajouter une matière'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}>
                <FiX />
              </button>
            </div>

            <div className="grille-form">
              <div className="champ">
                <label>Nom de la matière *</label>
                <input name="nom" value={form.nom} onChange={changer} required placeholder="ex : Mathématiques" />
              </div>

              <div className="champ">
                <label>Niveau *</label>
                <select name="niveau" value={form.niveau} onChange={changer}>
                  {niveaux.map((n) => <option key={n}>{n}</option>)}
                </select>
              </div>

              <div className="champ">
                <label>Coefficient *</label>
                <input type="number" name="coefficient" value={form.coefficient} onChange={changer}
                  min={0.5} max={10} step={0.5} required />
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