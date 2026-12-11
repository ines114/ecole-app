const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();

router.use(verifierToken, autoriser('admin'));

// Colonnes renvoyées (on ne renvoie JAMAIS le mot de passe)
const colonnes = 'id, nom, prenom, email, telephone, specialite, actif';

// ===== LISTE =====
router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT ${colonnes},
              (SELECT STRING_AGG(c.niveau || ' ' || c.section, ', ')
               FROM classes c WHERE c.enseignant_id = u.id AND c.supprime = FALSE) AS classes
       FROM utilisateurs u
       WHERE role = 'enseignant' AND supprime = FALSE
       ORDER BY nom, prenom`
    );
    res.json(resultat.rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== AJOUTER =====
router.post('/', async (req, res) => {
  const { nom, prenom, email, telephone, specialite, mot_de_passe } = req.body;

  if (!nom || !prenom || !email || !mot_de_passe) {
    return res.status(400).json({ message: 'Nom, prénom, email et mot de passe sont obligatoires' });
  }
  if (mot_de_passe.length < 6) {
    return res.status(400).json({ message: 'Le mot de passe doit contenir au moins 6 caractères' });
  }

  try {
    // Vérifier que l'email n'existe pas déjà
    const existe = await pool.query('SELECT id FROM utilisateurs WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      return res.status(400).json({ message: 'Cet email est déjà utilisé' });
    }

    const mdpChiffre = await bcrypt.hash(mot_de_passe, 10);
    const resultat = await pool.query(
      `INSERT INTO utilisateurs (nom, prenom, email, telephone, specialite, mot_de_passe, role)
       VALUES ($1, $2, $3, $4, $5, $6, 'enseignant') RETURNING ${colonnes}`,
      [nom, prenom, email, telephone, specialite, mdpChiffre]
    );
    await journaliser(req.user.id, 'ajout', 'utilisateurs', resultat.rows[0].id, null, resultat.rows[0]);
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER =====
router.put('/:id', async (req, res) => {
  const { nom, prenom, email, telephone, specialite, actif } = req.body;
  const id = req.params.id;

  if (!nom || !prenom || !email) {
    return res.status(400).json({ message: 'Nom, prénom et email sont obligatoires' });
  }

  try {
    const avant = await pool.query(
      `SELECT ${colonnes} FROM utilisateurs WHERE id = $1 AND role = 'enseignant' AND supprime = FALSE`, [id]
    );
    if (avant.rows.length === 0) {
      return res.status(404).json({ message: 'Enseignant introuvable' });
    }

    // L'email ne doit pas appartenir à un autre utilisateur
    const existe = await pool.query('SELECT id FROM utilisateurs WHERE email = $1 AND id <> $2', [email, id]);
    if (existe.rows.length > 0) {
      return res.status(400).json({ message: 'Cet email est déjà utilisé' });
    }

    const resultat = await pool.query(
      `UPDATE utilisateurs SET nom = $1, prenom = $2, email = $3, telephone = $4, specialite = $5, actif = $6
       WHERE id = $7 RETURNING ${colonnes}`,
      [nom, prenom, email, telephone, specialite, actif, id]
    );
    await journaliser(req.user.id, 'modification', 'utilisateurs', id, avant.rows[0], resultat.rows[0]);
    res.json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== SUPPRIMER (contrôlée + logique) =====
router.delete('/:id', async (req, res) => {
  const id = req.params.id;
  try {
    // Impossible si l'enseignant est titulaire d'une classe
    const classes = await pool.query(
      'SELECT COUNT(*) FROM classes WHERE enseignant_id = $1 AND supprime = FALSE', [id]
    );
    if (Number(classes.rows[0].count) > 0) {
      return res.status(400).json({
        message: 'Impossible : cet enseignant est titulaire d\'une classe. Changez d\'abord le titulaire.'
      });
    }

    const resultat = await pool.query(
      `UPDATE utilisateurs SET supprime = TRUE, actif = FALSE WHERE id = $1 RETURNING ${colonnes}`, [id]
    );
    await journaliser(req.user.id, 'suppression', 'utilisateurs', id, resultat.rows[0], null);
    res.json({ message: 'Enseignant supprimé' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;