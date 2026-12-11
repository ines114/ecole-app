import { useEffect, useState } from 'react';
import { FiPlus, FiTrash2, FiX, FiEdit3, FiAward, FiClipboard } from 'react-icons/fi';
import { api } from '../api';

const videEval = { matiere_id: '', titre: '', type: 'controle', date_eval: '' };

// Couleur selon la moyenne
function couleurNote(n) {
  if (n === null || n === undefined) return '';
  if (n >= 14) return 'etiquette etiquette-vert';
  if (n >= 10) return 'etiquette etiquette-orange';
  return 'etiquette etiquette-rouge';
}

export default function Notes() {
  const [options, setOptions] = useState({ classes: [], matieres: [] });
  const [classeId, setClasseId] = useState('');
  const [trimestre, setTrimestre] = useState(1);
  const [onglet, setOnglet] = useState('evaluations');
  const [evaluations, setEvaluations] = useState([]);
  const [moyennes, setMoyennes] = useState([]);
  const [message, setMessage] = useState({ type: '', texte: '' });

  // Fenêtre "nouvelle évaluation"
  const [modalEval, setModalEval] = useState(false);
  const [formEval, setFormEval] = useState(videEval);

  // Fenêtre "saisie des notes"
  const [saisie, setSaisie] = useState(null); // { evaluation, eleves }

  // Charger les classes et matières, puis choisir la première classe
  useEffect(() => {
    api('/notes/options').then((o) => {
      setOptions(o);
      if (o.classes.length > 0) setClasseId(o.classes[0].id);
    });
  }, []);

  // Recharger quand la classe ou le trimestre change
  useEffect(() => {
    if (classeId) charger();
  }, [classeId, trimestre]);

  async function charger() {
    try {
      const evs = await api('/notes/evaluations?classe_id=' + classeId);
      setEvaluations(evs.filter((e) => e.trimestre === Number(trimestre)));
      setMoyennes(await api('/notes/moyennes?classe_id=' + classeId + '&trimestre=' + trimestre));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  // ===== Créer une évaluation =====
  async function creerEvaluation(e) {
    e.preventDefault();
    try {
      await api('/notes/evaluations', {
        method: 'POST',
        body: { ...formEval, classe_id: classeId, trimestre }
      });
      setModalEval(false);
      setMessage({ type: 'succes', texte: 'Évaluation créée. Cliquez sur « Saisir les notes ».' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimerEvaluation(ev) {
    if (!window.confirm('Supprimer l\'évaluation « ' + ev.titre + ' » et ses notes ?')) return;
    await api('/notes/evaluations/' + ev.id, { method: 'DELETE' });
    setMessage({ type: 'succes', texte: 'Évaluation supprimée' });
    charger();
  }

  // ===== Saisie des notes =====
  async function ouvrirSaisie(ev) {
    const data = await api('/notes/evaluations/' + ev.id);
    // Les notes null deviennent '' pour les champs de saisie
    data.eleves = data.eleves.map((el) => ({ ...el, note: el.note === null ? '' : Number(el.note) }));
    setSaisie(data);
  }

  function changerNote(eleveId, valeur) {
    setSaisie({
      ...saisie,
      eleves: saisie.eleves.map((el) => (el.id === eleveId ? { ...el, note: valeur } : el))
    });
  }

  async function enregistrerNotes(e) {
    e.preventDefault();
    try {
      const notes = saisie.eleves.map((el) => ({ eleve_id: el.id, note: el.note }));
      await api('/notes/evaluations/' + saisie.evaluation.id + '/notes', { method: 'PUT', body: { notes } });
      setSaisie(null);
      setMessage({ type: 'succes', texte: 'Notes enregistrées avec succès' });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  if (options.classes.length === 0) {
    return (
      <div className="carte vide">
        <FiClipboard />
        <p>Aucune classe disponible. Vous devez être titulaire d'une classe pour saisir des notes.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Notes & moyennes</h1>
          <p className="texte-gris">Évaluations, saisie des notes et classement</p>
        </div>
        <button className="btn btn-principal" onClick={() => { setFormEval(videEval); setModalEval(true); }}>
          <FiPlus /> Nouvelle évaluation
        </button>
      </div>

      {/* Filtres : classe + trimestre */}
      <div className="filtres">
        <div className="champ">
          <label>Classe</label>
          <select value={classeId} onChange={(e) => setClasseId(e.target.value)}>
            {options.classes.map((c) => (
              <option key={c.id} value={c.id}>{c.niveau} {c.section}</option>
            ))}
          </select>
        </div>
        <div className="champ">
          <label>Trimestre</label>
          <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)}>
            <option value={1}>1er trimestre</option>
            <option value={2}>2ème trimestre</option>
            <option value={3}>3ème trimestre</option>
          </select>
        </div>
      </div>

      {message.texte && (
        <div className={'alerte alerte-' + message.type}>{message.texte}</div>
      )}

      {/* Onglets */}
      <div className="onglets">
        <button className={onglet === 'evaluations' ? 'actif' : ''} onClick={() => setOnglet('evaluations')}>
          <FiEdit3 /> Évaluations ({evaluations.length})
        </button>
        <button className={onglet === 'moyennes' ? 'actif' : ''} onClick={() => setOnglet('moyennes')}>
          <FiAward /> Moyennes et classement
        </button>
      </div>

      <div className="carte">
        {/* ===== Onglet évaluations ===== */}
        {onglet === 'evaluations' && (
          evaluations.length === 0 ? (
            <div className="vide">
              <FiEdit3 />
              <p>Aucune évaluation pour ce trimestre</p>
            </div>
          ) : (
            <table className="tableau">
              <thead>
                <tr>
                  <th>Évaluation</th>
                  <th>Matière</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Notes saisies</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {evaluations.map((ev) => (
                  <tr key={ev.id}>
                    <td><strong>{ev.titre}</strong></td>
                    <td>{ev.matiere} <span className="texte-gris petit">(coef {Number(ev.coefficient)})</span></td>
                    <td>
                      <span className={ev.type === 'examen' ? 'etiquette etiquette-rouge' : 'etiquette etiquette-vert'}>
                        {ev.type === 'examen' ? 'Examen' : 'Contrôle'}
                      </span>
                    </td>
                    <td>{ev.date_eval ? ev.date_eval.split('-').reverse().join('/') : '—'}</td>
                    <td>{ev.nb_notes}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-principal btn-petit" onClick={() => ouvrirSaisie(ev)}>
                          Saisir les notes
                        </button>
                        <button className="btn-icone danger" title="Supprimer" onClick={() => supprimerEvaluation(ev)}>
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}

        {/* ===== Onglet moyennes ===== */}
        {onglet === 'moyennes' && (
          moyennes.length === 0 ? (
            <div className="vide">
              <FiAward />
              <p>Aucune note saisie pour ce trimestre</p>
            </div>
          ) : (
            <table className="tableau">
              <thead>
                <tr>
                  <th>Rang</th>
                  <th>Élève</th>
                  <th>Détail par matière</th>
                  <th>Moyenne générale</th>
                </tr>
              </thead>
              <tbody>
                {moyennes.map((m) => (
                  <tr key={m.eleve_id}>
                    <td><span className="rang">{m.rang}</span></td>
                    <td><strong>{m.prenom} {m.nom}</strong></td>
                    <td>
                      {m.matieres.map((mat) => (
                        <div key={mat.matiere} className="petit">
                          {mat.matiere} : <strong>{mat.moyenne}</strong> <span className="texte-gris">(×{mat.coefficient})</span>
                        </div>
                      ))}
                    </td>
                    <td><span className={couleurNote(m.moyenne_generale)}>{m.moyenne_generale} / 20</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

      {/* ===== Fenêtre : nouvelle évaluation ===== */}
      {modalEval && (
        <div className="modal-fond" onClick={() => setModalEval(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={creerEvaluation}>
            <div className="modal-entete">
              <h2>Nouvelle évaluation</h2>
              <button type="button" className="btn-icone" onClick={() => setModalEval(false)}><FiX /></button>
            </div>
            <div className="grille-form">
              <div className="champ pleine-largeur">
                <label>Titre *</label>
                <input value={formEval.titre} onChange={(e) => setFormEval({ ...formEval, titre: e.target.value })}
                  required placeholder="ex : Contrôle 1" />
              </div>
              <div className="champ">
                <label>Matière *</label>
                <select value={formEval.matiere_id} onChange={(e) => setFormEval({ ...formEval, matiere_id: e.target.value })} required>
                  <option value="">-- Choisir --</option>
                  {options.matieres.map((m) => (
                    <option key={m.id} value={m.id}>{m.nom} ({m.niveau}, coef {Number(m.coefficient)})</option>
                  ))}
                </select>
              </div>
              <div className="champ">
                <label>Type *</label>
                <select value={formEval.type} onChange={(e) => setFormEval({ ...formEval, type: e.target.value })}>
                  <option value="controle">Contrôle continu</option>
                  <option value="examen">Examen trimestriel</option>
                </select>
              </div>
              <div className="champ">
                <label>Date</label>
                <input type="date" value={formEval.date_eval} onChange={(e) => setFormEval({ ...formEval, date_eval: e.target.value })} />
              </div>
            </div>
            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setModalEval(false)}>Annuler</button>
              <button className="btn btn-principal">Créer</button>
            </div>
          </form>
        </div>
      )}

      {/* ===== Fenêtre : saisie des notes ===== */}
      {saisie && (
        <div className="modal-fond" onClick={() => setSaisie(null)}>
          <form className="modal modal-large" onClick={(e) => e.stopPropagation()} onSubmit={enregistrerNotes}>
            <div className="modal-entete">
              <div>
                <h2>{saisie.evaluation.titre}</h2>
                <p className="texte-gris">{saisie.evaluation.matiere} — notes sur 20</p>
              </div>
              <button type="button" className="btn-icone" onClick={() => setSaisie(null)}><FiX /></button>
            </div>

            {saisie.eleves.length === 0 ? (
              <p className="texte-gris">Aucun élève dans cette classe.</p>
            ) : (
              <table className="tableau">
                <thead>
                  <tr>
                    <th>Élève</th>
                    <th>Note / 20</th>
                  </tr>
                </thead>
                <tbody>
                  {saisie.eleves.map((el) => (
                    <tr key={el.id}>
                      <td>{el.prenom} {el.nom}</td>
                      <td>
                        <input
                          className="champ-note"
                          type="number" min={0} max={20} step={0.25}
                          value={el.note}
                          onChange={(e) => changerNote(el.id, e.target.value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setSaisie(null)}>Annuler</button>
              <button className="btn btn-principal">Enregistrer les notes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}