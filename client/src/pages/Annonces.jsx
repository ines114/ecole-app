import { useEffect, useState } from 'react';
import { FiPlus, FiX, FiVolume2, FiLock, FiCornerDownRight } from 'react-icons/fi';
import { api, getUser } from '../api';

const nomsCibles = { tous: 'Tout le monde', parent: 'Parents', enseignant: 'Enseignants', eleve: 'Élèves' };
const vide = { titre: '', contenu: '', cible: 'tous', corrige_id: '' };

export default function Annonces() {
  const user = getUser();
  const admin = user.role === 'admin';

  const [annonces, setAnnonces] = useState([]);
  const [form, setForm] = useState(vide);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    setAnnonces(await api('/annonces'));
  }

  useEffect(() => {
    charger();
  }, []);

  // Ouvrir le formulaire (vide, ou pré-rempli pour corriger une annonce)
  function ouvrir(aCorriger) {
    if (aCorriger) {
      setForm({ titre: 'Correction : ' + aCorriger.titre, contenu: '', cible: aCorriger.cible, corrige_id: aCorriger.id });
    } else {
      setForm(vide);
    }
    setModalOuverte(true);
  }

  async function publier(e) {
    e.preventDefault();
    if (!window.confirm('Une annonce publiée ne pourra plus être modifiée ni supprimée. Publier ?')) return;
    try {
      await api('/annonces', { method: 'POST', body: form });
      setModalOuverte(false);
      setMessage({ type: 'succes', texte: 'Annonce publiée' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Annonces</h1>
          <p className="texte-gris">Informations, événements et rappels de l'école</p>
        </div>
        {admin && (
          <button className="btn btn-principal" onClick={() => ouvrir(null)}>
            <FiPlus /> Publier une annonce
          </button>
        )}
      </div>

      {message.texte && <div className={'alerte alerte-' + message.type}>{message.texte}</div>}

      {annonces.length === 0 && (
        <div className="carte vide"><FiVolume2 /><p>Aucune annonce pour le moment</p></div>
      )}

      {/* Liste des annonces (fil d'actualité) */}
      <div className="liste-annonces">
        {annonces.map((a) => (
          <div key={a.id} className={'carte annonce-carte' + (a.corrige_id ? ' corrective' : '')}>
            <div className="annonce-entete">
              <div className="annonce-icone"><FiVolume2 /></div>
              <div className="annonce-infos">
                <h3>{a.titre}</h3>
                <span className="texte-gris petit">
                  {a.auteur} · {new Date(a.publie_le).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}
                </span>
              </div>
              <span className="badge">{nomsCibles[a.cible]}</span>
            </div>

            {a.corrige_id && (
              <p className="annonce-corrige">
                <FiCornerDownRight /> Corrige l'annonce : « {a.titre_corrige} »
              </p>
            )}

            <p className="annonce-contenu">{a.contenu}</p>

            {admin && (
              <div className="annonce-pied">
                <span className="texte-gris petit"><FiLock /> Publiée : non modifiable</span>
                <button className="btn btn-secondaire btn-petit" onClick={() => ouvrir(a)}>
                  Publier une correction
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Fenêtre de publication */}
      {modalOuverte && (
        <div className="modal-fond" onClick={() => setModalOuverte(false)}>
          <form className="modal modal-large" onClick={(e) => e.stopPropagation()} onSubmit={publier}>
            <div className="modal-entete">
              <h2>{form.corrige_id ? 'Annonce corrective' : 'Nouvelle annonce'}</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}><FiX /></button>
            </div>

            <div className="grille-form">
              <div className="champ pleine-largeur">
                <label>Titre *</label>
                <input value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} required autoComplete="off" />
              </div>
              <div className="champ pleine-largeur">
                <label>Visible par</label>
                <select value={form.cible} onChange={(e) => setForm({ ...form, cible: e.target.value })}>
                  <option value="tous">Tout le monde</option>
                  <option value="parent">Parents uniquement</option>
                  <option value="enseignant">Enseignants uniquement</option>
                  <option value="eleve">Élèves uniquement</option>
                </select>
              </div>
              <div className="champ pleine-largeur">
                <label>Contenu *</label>
                <textarea rows={6} value={form.contenu} onChange={(e) => setForm({ ...form, contenu: e.target.value })} required />
              </div>
            </div>

            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setModalOuverte(false)}>Annuler</button>
              <button className="btn btn-principal">Publier</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}