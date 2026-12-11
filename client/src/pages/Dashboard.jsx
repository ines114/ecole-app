import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiUsers, FiBriefcase, FiLayers, FiBook, FiHeart,
  FiCalendar, FiAward, FiFileText, FiDollarSign, FiMessageCircle, FiUserPlus
} from 'react-icons/fi';
import { api, getUser } from '../api';

// Petite carte de statistique (réutilisable)
function Carte({ titre, valeur, icone, couleur }) {
  return (
    <div className="carte-stat">
      <div className={'stat-icone ' + couleur}>{icone}</div>
      <div>
        <span>{titre}</span>
        <strong>{valeur}</strong>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const user = getUser();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState('');

  // Au chargement de la page, on demande les chiffres au serveur
  useEffect(() => {
    api('/dashboard')
      .then((d) => setData(d))
      .catch((err) => setErreur(err.message));
  }, []);

  const aujourdhui = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  if (erreur) return <div className="alerte alerte-erreur">{erreur}</div>;
  if (!data) return <p className="texte-gris">Chargement...</p>;

  const s = data.stats;

  return (
    <div>
      {/* Bannière de bienvenue */}
      <div className="banniere">
        <span className="banniere-date">{aujourdhui}</span>
        <h1>Bonjour {user.prenom} 👋</h1>
        <p>Voici le résumé de l'année scolaire {data.anneeScolaire}.</p>
      </div>

      {/* Cartes de statistiques selon le rôle */}
      <div className="grille-stats">
        {(user.role === 'admin' || user.role === 'comptable') && (
          <>
            <Carte titre="Élèves" valeur={s.eleves} icone={<FiUsers />} couleur="bleu" />
            <Carte titre="Enseignants" valeur={s.enseignants} icone={<FiBriefcase />} couleur="vert" />
            <Carte titre="Classes" valeur={s.classes} icone={<FiLayers />} couleur="orange" />
            <Carte titre="Matières" valeur={s.matieres} icone={<FiBook />} couleur="rose" />
          </>
        )}
        {user.role === 'enseignant' && (
          <Carte titre="Mes classes" valeur={s.classes} icone={<FiLayers />} couleur="bleu" />
        )}
        {user.role === 'parent' && (
          <Carte titre="Mes enfants" valeur={s.enfants} icone={<FiHeart />} couleur="rose" />
        )}
      </div>

      {/* Accès rapides */}
      <div className="carte">
        <h3 className="carte-titre">Accès rapides</h3>
        <div className="raccourcis">
          {user.role === 'admin' && (
            <>
              <Link to="/inscriptions"><FiUserPlus /> Inscriptions</Link>
              <Link to="/classes"><FiLayers /> Classes</Link>
            </>
          )}
          {user.role !== 'comptable' && <Link to="/emploi-du-temps"><FiCalendar /> Emploi du temps</Link>}
          {user.role !== 'comptable' && <Link to="/notes"><FiAward /> Notes</Link>}
          {user.role !== 'comptable' && <Link to="/devoirs"><FiFileText /> Devoirs</Link>}
          {user.role !== 'eleve' && user.role !== 'enseignant' && (
            <Link to="/paiements"><FiDollarSign /> Paiements</Link>
          )}
          <Link to="/messages"><FiMessageCircle /> Messagerie</Link>
        </div>
      </div>
    </div>
  );
}