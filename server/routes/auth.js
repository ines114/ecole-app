const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { verifierToken } = require('../middleware/auth');
const router = express.Router();

// POST /api/auth/login : connexion
router.post('/login', async (req, res) => {
  const { email, mot_de_passe } = req.body;

  // 1. Vérifier que les champs sont remplis
  if (!email || !mot_de_passe) {
    return res.status(400).json({ message: 'Email et mot de passe obligatoires' });
  }

  try {
    // 2. Chercher l'utilisateur par son email
    const resultat = await pool.query(
      'SELECT * FROM utilisateurs WHERE email = $1 AND supprime = FALSE',
      [email]
    );
    const user = resultat.rows[0];

    if (!user) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    // 3. Comparer le mot de passe avec celui chiffré dans la base
    const ok = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!ok) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }

    // 4. Créer le token (valable 8 heures)
    const infos = { id: user.id, nom: user.nom, prenom: user.prenom, role: user.role };
    const token = jwt.sign(infos, process.env.JWT_SECRET, { expiresIn: '8h' });

    res.json({ token, user: infos });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});
// GET /api/auth/me : infos de l'utilisateur connecté (route protégée)
router.get('/me', verifierToken, (req, res) => {
  res.json(req.user);
});
module.exports = router;