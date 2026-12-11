import { useEffect, useState } from 'react';
import { FiDownload, FiAward } from 'react-icons/fi';
import { api, telecharger } from '../api';

// Couleur selon la moyenne
function couleurNote(n) {
  if (n === null) return 'etiquette';
  if (n >= 14) return 'etiquette etiquette-vert';
  if (n >= 10) return 'etiquette etiquette-orange';
  return 'etiquette etiquette-rouge';
}

export default function MesNotes() {
  const [trimestre, setTrimestre] = useState(1);
  const [enfants, setEnfants] = useState([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    setChargement(true);
    api('/bulletins/mes-enfants?trimestre=' + trimestre)
      .then(setEnfants)
      .finally(() => setChargement(false));
  }, [trimestre]);

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Notes & bulletins</h1>
          <p className="texte-gris">Suivez les résultats scolaires en temps réel</p>
        </div>
        <div className="champ">
          <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)}>
            <option value={1}>1er trimestre</option>
            <option value={2}>2ème trimestre</option>
            <option value={3}>3ème trimestre</option>
          </select>
        </div>
      </div>

      {chargement && <p className="texte-gris">Chargement...</p>}

      {!chargement && enfants.length === 0 && (
        <div className="carte vide">
          <FiAward />
          <p>Aucun élève associé à votre compte</p>
        </div>
      )}

      {/* Une carte par enfant */}
      <div className="grille-bulletins">
        {enfants.map((e) => (
          <div key={e.id} className="carte">
            <div className="bulletin-entete">
              <div className="personne">
                <div className="avatar">{e.prenom[0]}{e.nom[0]}</div>
                <div>
                  <strong>{e.prenom} {e.nom}</strong>
                  <div className="texte-gris petit">{e.classe || 'Non affecté'}</div>
                </div>
              </div>
              <div className="moyenne-generale">
                <span className="texte-gris petit">Moyenne générale</span>
                <span className={couleurNote(e.generale)}>
                  {e.generale !== null ? e.generale.toFixed(2) + ' / 20' : '—'}
                </span>
              </div>
            </div>

            {e.matieres.length === 0 ? (
              <p className="texte-gris">Aucune note pour ce trimestre.</p>
            ) : (
              <table className="tableau">
                <thead>
                  <tr>
                    <th>Matière</th>
                    <th>Coef.</th>
                    <th>Moyenne</th>
                  </tr>
                </thead>
                <tbody>
                  {e.matieres.map((m) => (
                    <tr key={m.matiere}>
                      <td>{m.matiere}</td>
                      <td>{m.coefficient}</td>
                      <td><strong>{m.moyenne.toFixed(2)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <button
              className="btn btn-principal btn-large"
              onClick={() => telecharger('/bulletins/' + e.id + '/' + trimestre, 'bulletin-' + e.nom + '-T' + trimestre + '.pdf')}
            >
              <FiDownload /> Télécharger le bulletin PDF
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}