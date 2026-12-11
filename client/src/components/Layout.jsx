import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FiGrid, FiUsers, FiUserPlus, FiBriefcase, FiLayers, FiBook, FiHome,
  FiCalendar, FiAward, FiUserX, FiFileText, FiDollarSign, FiMessageCircle,
  FiVolume2, FiLogOut, FiMenu, FiBell
} from 'react-icons/fi';
import { getUser } from '../api';

// Menu : chaque lien indique les rôles qui ont le droit de le voir
const menu = [
  { section: 'Principal' },
  { lien: '/', texte: 'Tableau de bord', icone: <FiGrid />, roles: ['admin', 'enseignant', 'parent', 'eleve', 'comptable'] },
  { lien: '/eleves', texte: 'Élèves', icone: <FiUsers />, roles: ['admin', 'comptable'] },
  { lien: '/inscriptions', texte: 'Inscriptions', icone: <FiUserPlus />, roles: ['admin', 'comptable'] },
  { lien: '/enseignants', texte: 'Enseignants', icone: <FiBriefcase />, roles: ['admin'] },
  { lien: '/classes', texte: 'Classes', icone: <FiLayers />, roles: ['admin'] },
  { lien: '/matieres', texte: 'Matières', icone: <FiBook />, roles: ['admin'] },
  { lien: '/salles', texte: 'Salles', icone: <FiHome />, roles: ['admin'] },

  { section: 'Scolarité' },
  { lien: '/emploi-du-temps', texte: 'Emploi du temps', icone: <FiCalendar />, roles: ['admin', 'enseignant', 'parent', 'eleve'] },
  { lien: '/notes', texte: 'Notes & bulletins', icone: <FiAward />, roles: ['admin', 'enseignant', 'parent', 'eleve'] },
  { lien: '/absences', texte: 'Absences', icone: <FiUserX />, roles: ['admin', 'enseignant', 'parent'] },
  { lien: '/devoirs', texte: 'Devoirs', icone: <FiFileText />, roles: ['admin', 'enseignant', 'parent', 'eleve'] },
  { lien: '/paiements', texte: 'Paiements', icone: <FiDollarSign />, roles: ['admin', 'comptable', 'parent'] },

  { section: 'Communication' },
  { lien: '/messages', texte: 'Messagerie', icone: <FiMessageCircle />, roles: ['admin', 'enseignant', 'parent', 'eleve', 'comptable'] },
  { lien: '/annonces', texte: 'Annonces', icone: <FiVolume2 />, roles: ['admin', 'enseignant', 'parent', 'eleve', 'comptable'] }
];

const nomsRoles = {
  admin: 'Administrateur',
  enseignant: 'Enseignant',
  parent: 'Parent',
  eleve: 'Élève',
  comptable: 'Comptable'
};

export default function Layout({ children }) {
  const user = getUser();
  const navigate = useNavigate();
  const [menuOuvert, setMenuOuvert] = useState(false);

  function deconnexion() {
    localStorage.clear();
    navigate('/login');
  }

  // On garde seulement les liens autorisés pour le rôle de l'utilisateur
  const liens = menu.filter((m) => m.section || m.roles.includes(user.role));

  return (
    <div className="app">
      {/* ===== Menu latéral ===== */}
      <aside className={menuOuvert ? 'sidebar ouvert' : 'sidebar'}>
        <div className="logo">
          <div className="logo-icone">É</div>
          <div>
            <strong>Aboukacem Chebbi</strong>
            <span>École primaire</span>
          </div>
        </div>

        <nav>
          {liens.map((m, i) =>
            m.section ? (
              <p key={i} className="section">{m.section}</p>
            ) : (
              <NavLink key={i} to={m.lien} end onClick={() => setMenuOuvert(false)}>
                {m.icone}
                <span>{m.texte}</span>
              </NavLink>
            )
          )}
        </nav>

        <button className="btn-deconnexion" onClick={deconnexion}>
          <FiLogOut /> <span>Déconnexion</span>
        </button>
      </aside>

      {/* Fond sombre derrière le menu (sur mobile) */}
      {menuOuvert && <div className="fond" onClick={() => setMenuOuvert(false)}></div>}

      {/* ===== Partie principale ===== */}
      <div className="principal">
        <header className="topbar">
          <button className="btn-menu" onClick={() => setMenuOuvert(true)}>
            <FiMenu />
          </button>
          <div className="topbar-droite">
            <button className="btn-notif" title="Notifications">
              <FiBell />
            </button>
            <div className="profil">
              <div className="avatar">{user.prenom[0]}{user.nom[0]}</div>
              <div className="profil-texte">
                <strong>{user.prenom} {user.nom}</strong>
                <span>{nomsRoles[user.role]}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="contenu">{children}</main>
      </div>
    </div>
  );
}