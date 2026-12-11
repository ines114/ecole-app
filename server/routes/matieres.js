const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();

// Il faut être connecté ET être admin
router.use(verifierToken, autoriser('admin'));

// ===== LISTE =====
router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query(
      'SELECT * FROM matieres WHERE supprime = FALSE ORDER BY niveau, nom'
    );
    res.json(resultat.rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== AJOUTER =====
router.post('/', async (req, res) => {
  const { nom, coefficient, niveau } = req.body;

  if (!nom || !coefficient || !niveau) {
    return res.status(400).json({ message: 'Nom, coefficient et niveau sont obligatoires' });
  }
  if (coefficient <= 0) {
    return res.status(400).json({ message: 'Le coefficient doit être supérieur à 0' });
  }

  try {
    const resultat = await pool.query(
      'INSERT INTO matieres (nom, coefficient, niveau) VALUES ($1, $2, $3) RETURNING *',
      [nom, coefficient, niveau]
    );
    await journaliser(req.user.id, 'ajout', 'matieres', resultat.rows[0].id, null, resultat.rows[0]);
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER =====
router.put('/:id', async (req, res) => {
  const { nom, coefficient, niveau } = req.body;
  const id = req.params.id;

  if (!nom || !coefficient || !niveau) {
    return res.status(400).json({ message: 'Nom, coefficient et niveau sont obligatoires' });
  }

  try {
    const avant = await pool.query('SELECT * FROM matieres WHERE id = $1 AND supprime = FALSE', [id]);
    if (avant.rows.length === 0) {
      return res.status(404).json({ message: 'Matière introuvable' });
    }

    const resultat = await pool.query(
      'UPDATE matieres SET nom = $1, coefficient = $2, niveau = $3 WHERE id = $4 RETURNING *',
      [nom, coefficient, niveau, id]
    );
    await journaliser(req.user.id, 'modification', 'matieres', id, avant.rows[0], resultat.rows[0]);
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
    // Règle du cahier : impossible si des notes sont rattachées à cette matière
    const evaluations = await pool.query(
      'SELECT COUNT(*) FROM evaluations WHERE matiere_id = $1 AND supprime = FALSE', [id]
    );
    if (Number(evaluations.rows[0].count) > 0) {
      return res.status(400).json({
        message: 'Impossible : des évaluations et des notes sont rattachées à cette matière.'
      });
    }

    const resultat = await pool.query(
      'UPDATE matieres SET supprime = TRUE WHERE id = $1 RETURNING *', [id]
    );
    await journaliser(req.user.id, 'suppression', 'matieres', id, resultat.rows[0], null);
    res.json({ message: 'Matière supprimée' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;