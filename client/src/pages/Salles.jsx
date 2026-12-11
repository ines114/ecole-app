import { useEffect, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiHome } from 'react-icons/fi';
import { api } from '../api';

const vide = { nom: '', capacite: 30, disponible: true };

export default function Salles() {
  const [salles, setSalles] = useState([]);
  const [form, setForm] = useState(vide);
  const [idModif, setIdModif] = useState(null);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    try {
      setSalles(await api('/salles'));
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

  function ouvrirModif(s) {
    setForm({ nom: s.nom, capacite: s.capacite, disponible: s.disponible });
    setIdModif(s.id);
    setModalOuverte(true);
  }

  function changer(e) {
    // Pour une case à cocher, on prend "checked" (vrai/faux) au lieu de "value"
    const valeur = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: valeur });
  }

  async function enregistrer(e) {
    e.preventDefault();
    try {
      if (idModif) {
        await api('/salles/' + idModif, { method: 'PUT', body: form });
        setMessage({ type: 'succes', texte: 'Salle modifiée avec succès' });
      } else {
        await api('/salles', { method: 'POST', body: form });
        setMessage({ type: 'succes', texte: 'Salle ajoutée avec succès' });
      }
      setModalOuverte(false);
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(s) {
    if (!window.confirm('Supprimer la salle ' + s.nom + ' ?')) return;
    try {
      await api('/salles/' + s.id, { method: 'DELETE' });
      setMessage({ type: 'succes', texte: 'Salle supprimée' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Salles</h1>
          <p className="texte-gris">Salles de cours de l'école</p>
        </div>
        <button className="btn btn-principal" onClick={ouvrirAjout}>
          <FiPlus /> Ajouter une salle
        </button>
      </div>

      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      <div className="carte">
        {salles.length === 0 ? (
          <div className="vide">
            <FiHome />
            <p>Aucune salle pour le moment</p>
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Salle</th>
                <th>Capacité</th>
                <th>Disponibilité</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {salles.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.nom}</strong></td>
                  <td>{s.capacite} places</td>
                  <td>
                    {s.disponible
                      ? <span className="etiquette etiquette-vert">Disponible</span>
                      : <span className="etiquette etiquette-rouge">Indisponible</span>}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn-icone" title="Modifier" onClick={() => ouvrirModif(s)}>
                        <FiEdit2 />
                      </button>
                      <button className="btn-icone danger" title="Supprimer" onClick={() => supprimer(s)}>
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
              <h2>{idModif ? 'Modifier la salle' : 'Ajouter une salle'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}>
                <FiX />
              </button>
            </div>

            <div className="grille-form">
              <div className="champ">
                <label>Nom de la salle *</label>
                <input name="nom" value={form.nom} onChange={changer} required placeholder="ex : Salle 1" />
              </div>

              <div className="champ">
                <label>Capacité *</label>
                <input type="number" name="capacite" value={form.capacite} onChange={changer} min={1} max={100} required />
              </div>

              <label className="case">
                <input type="checkbox" name="disponible" checked={form.disponible} onChange={changer} />
                Salle disponible
              </label>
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