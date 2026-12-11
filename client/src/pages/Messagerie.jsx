import { useEffect, useState } from 'react';
import { FiEdit, FiInbox, FiSend, FiFileText, FiTrash2, FiX, FiDownload, FiLock, FiMail } from 'react-icons/fi';
import { api, telecharger } from '../api';

const nomsRoles = { admin: 'Administration', enseignant: 'Enseignant', parent: 'Parent', eleve: 'Élève', comptable: 'Comptabilité' };
const vide = { destinataire_id: '', objet: '', corps: '' };

function dateHeure(d) {
  return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function Messagerie() {
  const [boite, setBoite] = useState('recus');
  const [messages, setMessages] = useState([]);
  const [ouvert, setOuvert] = useState(null);
  const [destinataires, setDestinataires] = useState([]);
  const [form, setForm] = useState(vide);
  const [idBrouillon, setIdBrouillon] = useState(null);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [info, setInfo] = useState({ type: '', texte: '' });

  async function charger() {
    setMessages(await api('/messages?boite=' + boite));
  }

  useEffect(() => {
    setOuvert(null);
    charger();
  }, [boite]);

  useEffect(() => {
    api('/messages/destinataires').then(setDestinataires);
  }, []);

  // Ouvrir un message (ou un brouillon pour le modifier)
  async function ouvrir(m) {
    if (boite === 'brouillons') {
      setForm({ destinataire_id: m.destinataire_id, objet: m.objet, corps: m.corps });
      setIdBrouillon(m.id);
      setModalOuverte(true);
      return;
    }
    setOuvert(await api('/messages/' + m.id));
    charger(); // met à jour le statut "lu"
  }

  function nouveau() {
    setForm(vide);
    setIdBrouillon(null);
    setModalOuverte(true);
  }

  // brouillon = true -> enregistrer en brouillon, false -> envoyer
  async function enregistrer(brouillon) {
    if (!form.destinataire_id || !form.objet || !form.corps) {
      setInfo({ type: 'erreur', texte: 'Destinataire, objet et message sont obligatoires' });
      return;
    }
    try {
      const body = { ...form, brouillon };
      if (idBrouillon) {
        await api('/messages/' + idBrouillon, { method: 'PUT', body });
      } else {
        await api('/messages', { method: 'POST', body });
      }
      setModalOuverte(false);
      setInfo({ type: 'succes', texte: brouillon ? 'Brouillon enregistré' : 'Message envoyé' });
      charger();
    } catch (err) {
      setInfo({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(m) {
    const question = boite === 'brouillons' ? 'Supprimer ce brouillon ?' : 'Retirer ce message de votre boîte ?';
    if (!window.confirm(question)) return;
    try {
      const r = await api('/messages/' + m.id, { method: 'DELETE' });
      setInfo({ type: 'succes', texte: r.message });
      setOuvert(null);
      setModalOuverte(false);
      charger();
    } catch (err) {
      setInfo({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Messagerie</h1>
          <p className="texte-gris">Échanges entre l'école, les enseignants et les familles</p>
        </div>
        <button className="btn btn-principal" onClick={nouveau}>
          <FiEdit /> Nouveau message
        </button>
      </div>

      {info.texte && <div className={'alerte alerte-' + info.type}>{info.texte}</div>}

      <div className="messagerie">
        {/* ===== Colonne gauche : boîtes + liste ===== */}
        <div className="carte liste-messages">
          <div className="onglets onglets-pleins">
            <button className={boite === 'recus' ? 'actif' : ''} onClick={() => setBoite('recus')}><FiInbox /> Reçus</button>
            <button className={boite === 'envoyes' ? 'actif' : ''} onClick={() => setBoite('envoyes')}><FiSend /> Envoyés</button>
            <button className={boite === 'brouillons' ? 'actif' : ''} onClick={() => setBoite('brouillons')}><FiFileText /> Brouillons</button>
          </div>

          {messages.length === 0 && (
            <div className="vide"><FiMail /><p>Aucun message</p></div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={'message-ligne' + (ouvert && ouvert.id === m.id ? ' actif' : '') + (boite === 'recus' && !m.lu ? ' non-lu' : '')}
              onClick={() => ouvrir(m)}
            >
              <div className="avatar">{m.correspondant.split(' ').map((x) => x[0]).join('').slice(0, 2)}</div>
              <div className="message-resume">
                <div className="message-haut">
                  <strong>{m.correspondant}</strong>
                  <span className="texte-gris petit">{dateHeure(m.envoye_le)}</span>
                </div>
                <div className="message-objet">{m.objet}</div>
                <div className="texte-gris petit">{nomsRoles[m.role_correspondant]}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ===== Colonne droite : lecture ===== */}
        <div className="carte lecture">
          {!ouvert ? (
            <div className="vide"><FiMail /><p>Sélectionnez un message pour le lire</p></div>
          ) : (
            <div>
              <div className="lecture-entete">
                <div>
                  <h2>{ouvert.objet}</h2>
                  <p className="texte-gris">{dateHeure(ouvert.envoye_le)}</p>
                </div>
                {boite === 'recus' && (
                  <button className="btn-icone danger" title="Retirer de ma boîte" onClick={() => supprimer(ouvert)}>
                    <FiTrash2 />
                  </button>
                )}
              </div>

              <div className="lecture-corps">{ouvert.corps}</div>

              {/* Lien vers un reçu (message automatique après paiement) */}
              {ouvert.lien && (
                <button className="btn btn-secondaire" onClick={() => telecharger(ouvert.lien, 'recu.pdf')}>
                  <FiDownload /> Télécharger le reçu
                </button>
              )}

              {boite === 'envoyes' && (
                <p className="texte-gris petit immuable">
                  <FiLock /> Message envoyé : il ne peut plus être modifié ni supprimé.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===== Fenêtre : rédiger / modifier un brouillon ===== */}
      {modalOuverte && (
        <div className="modal-fond" onClick={() => setModalOuverte(false)}>
          <div className="modal modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-entete">
              <h2>{idBrouillon ? 'Modifier le brouillon' : 'Nouveau message'}</h2>
              <button className="btn-icone" onClick={() => setModalOuverte(false)}><FiX /></button>
            </div>

            <div className="grille-form">
              <div className="champ pleine-largeur">
                <label>Destinataire *</label>
                <select value={form.destinataire_id} onChange={(e) => setForm({ ...form, destinataire_id: e.target.value })}>
                  <option value="">-- Choisir --</option>
                  {destinataires.map((d) => (
                    <option key={d.id} value={d.id}>{d.prenom} {d.nom} ({nomsRoles[d.role]})</option>
                  ))}
                </select>
              </div>
              <div className="champ pleine-largeur">
                <label>Objet *</label>
                <input value={form.objet} onChange={(e) => setForm({ ...form, objet: e.target.value })} autoComplete="off" />
              </div>
              <div className="champ pleine-largeur">
                <label>Message *</label>
                <textarea rows={7} value={form.corps} onChange={(e) => setForm({ ...form, corps: e.target.value })} />
              </div>
            </div>

            <div className="modal-pied">
              {idBrouillon && (
                <button className="btn btn-secondaire" onClick={() => supprimer({ id: idBrouillon })}>
                  <FiTrash2 /> Supprimer
                </button>
              )}
              <button className="btn btn-secondaire" onClick={() => enregistrer(true)}>
                <FiFileText /> Enregistrer en brouillon
              </button>
              <button className="btn btn-principal" onClick={() => enregistrer(false)}>
                <FiSend /> Envoyer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}