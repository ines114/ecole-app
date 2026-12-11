const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();
const annee = process.env.ANNEE_SCOLAIRE;

// Toutes les routes : il faut être connecté ET être admin
router.use(verifierToken, autoriser('admin'));

// ===== LISTE des classes =====
router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT c.*, u.prenom || ' ' || u.nom AS enseignant,
              (SELECT COUNT(*) FROM eleves e WHERE e.classe_id = c.id AND e.supprime = FALSE) AS nb_eleves
       FROM classes c
       LEFT JOIN utilisateurs u ON u.id = c.enseignant_id
       WHERE c.supprime = FALSE AND c.annee_scolaire = $1
       ORDER BY c.niveau, c.section`,
      [annee]
    );
    res.json(resultat.rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Liste des enseignants (pour le menu déroulant du formulaire) =====
router.get('/enseignants', async (req, res) => {
  const resultat = await pool.query(
    "SELECT id, prenom, nom FROM utilisateurs WHERE role = 'enseignant' AND supprime = FALSE ORDER BY nom"
  );
  res.json(resultat.rows);
});

// ===== AJOUTER une classe =====
router.post('/', async (req, res) => {
  const { niveau, section, capacite, enseignant_id } = req.body;

  // Validation des champs obligatoires
  if (!niveau || !section || !capacite) {
    return res.status(400).json({ message: 'Niveau, section et capacité sont obligatoires' });
  }

  try {
    const resultat = await pool.query(
      `INSERT INTO classes (niveau, section, capacite, enseignant_id, annee_scolaire)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [niveau, section, capacite, enseignant_id || null, annee]
    );
    const classe = resultat.rows[0];
    await journaliser(req.user.id, 'ajout', 'classes', classe.id, null, classe);
    res.status(201).json(classe);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER une classe =====
router.put('/:id', async (req, res) => {
  const { niveau, section, capacite, enseignant_id } = req.body;
  const id = req.params.id;

  if (!niveau || !section || !capacite) {
    return res.status(400).json({ message: 'Niveau, section et capacité sont obligatoires' });
  }

  try {
    // On garde les anciennes valeurs pour le journal
    const avant = await pool.query('SELECT * FROM classes WHERE id = $1 AND supprime = FALSE', [id]);
    if (avant.rows.length === 0) {
      return res.status(404).json({ message: 'Classe introuvable' });
    }

    const resultat = await pool.query(
      `UPDATE classes SET niveau = $1, section = $2, capacite = $3, enseignant_id = $4
       WHERE id = $5 RETURNING *`,
      [niveau, section, capacite, enseignant_id || null, id]
    );
    await journaliser(req.user.id, 'modification', 'classes', id, avant.rows[0], resultat.rows[0]);
    res.json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== SUPPRIMER une classe (contrôlée + logique) =====
router.delete('/:id', async (req, res) => {
  const id = req.params.id;

  try {
    // Règle du cahier : impossible si des élèves sont encore dans la classe
    const eleves = await pool.query(
      'SELECT COUNT(*) FROM eleves WHERE classe_id = $1 AND supprime = FALSE', [id]
    );
    if (Number(eleves.rows[0].count) > 0) {
      return res.status(400).json({
        message: 'Impossible : cette classe contient encore des élèves. Réaffectez-les d\'abord.'
      });
    }

    // Suppression logique : on ne supprime pas vraiment
    const resultat = await pool.query(
      'UPDATE classes SET supprime = TRUE WHERE id = $1 RETURNING *', [id]
    );
    await journaliser(req.user.id, 'suppression', 'classes', id, resultat.rows[0], null);
    res.json({ message: 'Classe supprimée' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;