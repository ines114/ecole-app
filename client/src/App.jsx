import { Routes, Route, Navigate } from 'react-router-dom';
import { getUser } from './api';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Classes from './pages/Classes';
import Matieres from './pages/Matieres';
import Salles from './pages/Salles';
import Enseignants from './pages/Enseignants';
import Eleves from './pages/Eleves';
import Notes from './pages/Notes';
import MesNotes from './pages/MesNotes';
import Paiements from './pages/Paiements';
import Messagerie from './pages/Messagerie';
import Annonces from './pages/Annonces';

// Bloque l'accès si on n'est pas connecté, sinon affiche la page dans le Layout
function PageProtegee({ children }) {
  if (!getUser()) {
    return <Navigate to="/login" />;
  }
  return <Layout>{children}</Layout>;
}

// La page Notes change selon le rôle
function PageNotes() {
  const user = getUser();
  if (user.role === 'admin' || user.role === 'enseignant') {
    return <Notes />;
  }
  return <MesNotes />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PageProtegee><Dashboard /></PageProtegee>} />
      <Route path="/classes" element={<PageProtegee><Classes /></PageProtegee>} />
      <Route path="/matieres" element={<PageProtegee><Matieres /></PageProtegee>} />
      <Route path="/salles" element={<PageProtegee><Salles /></PageProtegee>} />
      <Route path="/enseignants" element={<PageProtegee><Enseignants /></PageProtegee>} />
      <Route path="/eleves" element={<PageProtegee><Eleves /></PageProtegee>} />
      <Route path="/notes" element={<PageProtegee><PageNotes /></PageProtegee>} />
      <Route path="/paiements" element={<PageProtegee><Paiements /></PageProtegee>} />
      <Route path="/messages" element={<PageProtegee><Messagerie /></PageProtegee>} />
      <Route path="/annonces" element={<PageProtegee><Annonces /></PageProtegee>} />

      {/* Pages pas encore faites */}
      <Route path="*" element={<PageProtegee><h2>Module en cours de développement</h2></PageProtegee>} />
    </Routes>
  );
}