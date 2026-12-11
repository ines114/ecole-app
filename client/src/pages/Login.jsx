import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiMail, FiLock, FiBookOpen, FiAward, FiMessageCircle } from 'react-icons/fi';
import { api } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  async function connexion(e) {
    e.preventDefault(); // empêche le rechargement de la page
    setErreur('');
    setChargement(true);
    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: { email, mot_de_passe: motDePasse }
      });
      // On garde le token et l'utilisateur dans le navigateur
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/'); // aller au tableau de bord
    } catch (err) {
      setErreur(err.message);
    }
    setChargement(false);
  }

  return (
    <div className="login-page">
      {/* Partie gauche : présentation de l'école */}
      <div className="login-gauche">
        <div className="login-logo">
          <div className="logo-icone">É</div>
          <span>École Aboukacem Chebbi</span>
        </div>

        <div>
          <h1>Bienvenue dans l'espace numérique de l'école</h1>
          <p>Suivez la scolarité, les notes, les devoirs et les paiements en un seul endroit.</p>

          <div className="login-points">
            <div><FiAward /> Notes et bulletins en temps réel</div>
            <div><FiBookOpen /> Devoirs et corrections en ligne</div>
            <div><FiMessageCircle /> Messagerie avec les enseignants</div>
          </div>
        </div>

        <small>© 2026 École primaire Aboukacem Chebbi</small>
      </div>

      {/* Partie droite : formulaire */}
      <div className="login-droite">
        <form className="login-form" onSubmit={connexion}>
          <h2>Connexion</h2>
          <p className="texte-gris">Entrez vos identifiants pour accéder à votre espace</p>

          {erreur && <div className="alerte alerte-erreur">{erreur}</div>}

          <label>Adresse e-mail</label>
          <div className="champ-icone">
            <FiMail />
            <input
              type="email"
              placeholder="exemple@ecole.tn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label>Mot de passe</label>
          <div className="champ-icone">
            <FiLock />
            <input
              type="password"
              placeholder="••••••"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              required
            />
          </div>

          <button className="btn btn-principal btn-large" disabled={chargement}>
            {chargement ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}