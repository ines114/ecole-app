import { useEffect, useState } from 'react';
import { FiPlus, FiX, FiDownload, FiTrash2, FiDollarSign, FiList, FiUsers } from 'react-icons/fi';
import { api, getUser, telecharger } from '../api';

const nomsModes = { especes: 'Espèces', virement: 'Virement', mobile: 'Mobile money' };
const aujourdhui = new Date().toISOString().split('T')[0];
const vide = { eleve_id: '', montant: '', mode: 'especes', date_paiement: aujourdhui, remarque: '' };

// Format monétaire : 1950 -> "1 950,000 DT"
function dt(n) {
  return Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 3 }) + ' DT';
}

export default function Paiements() {
  const user = getUser();
  const gestion = user.role === 'admin' || user.role === 'comptable';

  const [onglet, setOnglet] = useState('soldes');
  const [soldes, setSoldes] = useState([]);
  const [historique, setHistorique] = useState([]);
  const [options, setOptions] = useState({ tarifs: [], eleves: [], total: 0 });
  const [form, setForm] = useState(vide);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [message, setMessage] = useState({ type: '', texte: '' });

  async function charger() {
    try {
      setSoldes(await api('/paiements/soldes'));
      setHistorique(await api('/paiements'));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  useEffect(() => {
    charger();
    if (gestion) api('/paiements/options').then(setOptions);
  }, []);

  function changer(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Solde restant de l'élève choisi dans le formulaire
  const eleveChoisi = soldes.find((s) => s.id === Number(form.eleve_id));

  async function enregistrer(e) {
    e.preventDefault();
    try {
      const r = await api('/paiements', { method: 'POST', body: form });
      setModalOuverte(false);
      setMessage({
        type: 'succes',
        texte: 'Paiement enregistré. Nouveau solde : ' + dt(r.reste) +
          (r.messageEnvoye ? '. ✉️ Un message de confirmation a été envoyé au parent.' : ' (aucun parent associé).')
      });
      charger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  async function supprimer(p) {
    if (!window.confirm('Supprimer ce paiement de ' + dt(p.montant) + ' ?')) return;
    await api('/paiements/' + p.id, { method: 'DELETE' });
    setMessage({ type: 'succes', texte: 'Paiement supprimé' });
    charger();
  }

  // Totaux pour les cartes en haut
  const totalPaye = soldes.reduce((s, e) => s + e.paye, 0);
  const totalReste = soldes.reduce((s, e) => s + e.reste, 0);
  const nbImpayes = soldes.filter((e) => e.reste > 0).length;

  return (
    <div>
      <div className="entete-page">
        <div>
          <h1>Paiements</h1>
          <p className="texte-gris">{gestion ? 'Suivi financier de l\'école' : 'Situation financière de vos enfants'}</p>
        </div>
        {gestion && (
          <button className="btn btn-principal" onClick={() => { setForm(vide); setModalOuverte(true); }}>
            <FiPlus /> Enregistrer un paiement
          </button>
        )}
      </div>

      {message.texte && <div className={'alerte alerte-' + message.type}>{message.texte}</div>}

      {/* Cartes de résumé */}
      <div className="grille-stats">
        <div className="carte-stat">
          <div className="stat-icone vert"><FiDollarSign /></div>
          <div><span>Total encaissé</span><strong>{dt(totalPaye)}</strong></div>
        </div>
        <div className="carte-stat">
          <div className="stat-icone orange"><FiDollarSign /></div>
          <div><span>Reste à payer</span><strong>{dt(totalReste)}</strong></div>
        </div>
        <div className="carte-stat">
          <div className="stat-icone rose"><FiUsers /></div>
          <div><span>Élèves avec impayés</span><strong>{nbImpayes}</strong></div>
        </div>
      </div>

      {/* Onglets */}
      <div className="onglets">
        <button className={onglet === 'soldes' ? 'actif' : ''} onClick={() => setOnglet('soldes')}>
          <FiUsers /> Situation des élèves
        </button>
        <button className={onglet === 'historique' ? 'actif' : ''} onClick={() => setOnglet('historique')}>
          <FiList /> Historique ({historique.length})
        </button>
      </div>

      <div className="carte">
        {/* ===== Situation de chaque élève ===== */}
        {onglet === 'soldes' && (
          <table className="tableau">
            <thead>
              <tr>
                <th>Élève</th>
                <th>Payé</th>
                <th>Progression</th>
                <th>Reste</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {soldes.map((e) => {
                const pourcentage = e.total > 0 ? Math.min((e.paye / e.total) * 100, 100) : 0;
                return (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.prenom} {e.nom}</strong>
                      <div className="texte-gris petit">{e.classe || 'Non affecté'}</div>
                    </td>
                    <td>{dt(e.paye)}</td>
                    <td>
                      <div className="barre"><div style={{ width: pourcentage + '%' }}></div></div>
                      <span className="texte-gris petit">{Math.round(pourcentage)} %</span>
                    </td>
                    <td><strong>{dt(e.reste)}</strong></td>
                    <td>
                      {e.reste === 0
                        ? <span className="etiquette etiquette-vert">À jour</span>
                        : <span className="etiquette etiquette-rouge">Impayé</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* ===== Historique des paiements ===== */}
        {onglet === 'historique' && (
          historique.length === 0 ? (
            <div className="vide"><FiList /><p>Aucun paiement enregistré</p></div>
          ) : (
            <table className="tableau">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Élève</th>
                  <th>Montant</th>
                  <th>Mode</th>
                  <th>Reçu</th>
                </tr>
              </thead>
              <tbody>
                {historique.map((p) => (
                  <tr key={p.id}>
                    <td>{p.date_paiement.split('-').reverse().join('/')}</td>
                    <td>{p.prenom} {p.nom}</td>
                    <td><strong>{dt(p.montant)}</strong></td>
                    <td><span className="badge">{nomsModes[p.mode]}</span></td>
                    <td>
                      <div className="actions">
                        <button className="btn-icone" title="Télécharger le reçu"
                          onClick={() => telecharger('/paiements/' + p.id + '/recu', 'recu-' + p.id + '.pdf')}>
                          <FiDownload />
                        </button>
                        {gestion && (
                          <button className="btn-icone danger" title="Supprimer" onClick={() => supprimer(p)}>
                            <FiTrash2 />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

      {/* ===== Fenêtre : nouveau paiement ===== */}
      {modalOuverte && (
        <div className="modal-fond" onClick={() => setModalOuverte(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <div className="modal-entete">
              <h2>Enregistrer un paiement</h2>
              <button type="button" className="btn-icone" onClick={() => setModalOuverte(false)}><FiX /></button>
            </div>

            <div className="grille-form">
              <div className="champ pleine-largeur">
                <label>Élève *</label>
                <select name="eleve_id" value={form.eleve_id} onChange={changer} required>
                  <option value="">-- Choisir un élève --</option>
                  {options.eleves.map((e) => (
                    <option key={e.id} value={e.id}>{e.prenom} {e.nom} {e.classe ? '(' + e.classe + ')' : ''}</option>
                  ))}
                </select>
                {eleveChoisi && (
                  <p className="texte-gris petit">Reste à payer : <strong>{dt(eleveChoisi.reste)}</strong></p>
                )}
              </div>

              <div className="champ pleine-largeur">
                <label>Montant (DT) *</label>
                <input type="number" name="montant" value={form.montant} onChange={changer} min={0.001} step={0.001} required />
                {/* Boutons rapides depuis la grille tarifaire */}
                <div className="tarifs-rapides">
                  {options.tarifs.map((t) => (
                    <button type="button" key={t.id} onClick={() => setForm({ ...form, montant: Number(t.montant), remarque: t.libelle })}>
                      {t.libelle} : {Number(t.montant)} DT
                    </button>
                  ))}
                </div>
              </div>

              <div className="champ">
                <label>Mode de paiement *</label>
                <select name="mode" value={form.mode} onChange={changer}>
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement</option>
                  <option value="mobile">Mobile money</option>
                </select>
              </div>

              <div className="champ">
                <label>Date</label>
                <input type="date" name="date_paiement" value={form.date_paiement} onChange={changer} />
              </div>

              <div className="champ pleine-largeur">
                <label>Remarque</label>
                <input name="remarque" value={form.remarque} onChange={changer} autoComplete="off" />
              </div>
            </div>

            <div className="modal-pied">
              <button type="button" className="btn btn-secondaire" onClick={() => setModalOuverte(false)}>Annuler</button>
              <button className="btn btn-principal">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}