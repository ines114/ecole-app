require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./db');

const app = express();

app.use(cors());          // autorise React à appeler l'API
app.use(express.json());  // permet de lire les données JSON envoyées par React

// Routes de l'API
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/classes', require('./routes/classes'));
app.use('/api/matieres', require('./routes/matieres'));
app.use('/api/salles', require('./routes/salles'));
app.use('/api/enseignants', require('./routes/enseignants'));
app.use('/api/eleves', require('./routes/eleves'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/bulletins', require('./routes/bulletins'));
app.use('/api/paiements', require('./routes/paiements'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/annonces', require('./routes/annonces'));

// Route de test : vérifie la connexion à la base
app.get('/api/test', async (req, res) => {
  try {
    const resultat = await pool.query('SELECT NOW()');
    res.json({ message: 'Connexion à la base réussie', date: resultat.rows[0].now });
  } catch (err) {
    res.status(500).json({ message: 'Erreur base de données', erreur: err.message });
  }
});

// Route API inconnue
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Route introuvable' });
});

// ===== En production : Express sert aussi l'interface React compilée =====
const dossierClient = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(dossierClient));

// Toutes les autres adresses (/classes, /notes...) renvoient la page React
app.use((req, res) => {
  res.sendFile(path.join(dossierClient, 'index.html'));
});

const PORT = process.env.PORT || 5000;
const initBase = require('./initBase');

// On prépare la base, puis on démarre le serveur
initBase()
  .then(() => {
    app.listen(PORT, () => {
      console.log('Serveur lancé sur http://localhost:' + PORT);
    });
  })
  .catch((err) => {
    console.log('Erreur initialisation base :', err.message);
  });