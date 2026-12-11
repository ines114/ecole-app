const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();

router.use(verifierToken, autoriser('admin'));

// ===== LISTE =====
router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query('SELECT * FROM salles WHERE supprime = FALSE ORDER BY nom');
    res.json(resultat.rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== AJOUTER =====
router.post('/', async (req, res) => {
  const { nom, capacite, disponible } = req.body;

  if (!nom || !capacite) {
    return res.status(400).json({ message: 'Nom et capacité sont obligatoires' });
  }

  try {
    const resultat = await pool.query(
      'INSERT INTO salles (nom, capacite, disponible) VALUES ($1, $2, $3) RETURNING *',
      [nom, capacite, disponible]
    );
    await journaliser(req.user.id, 'ajout', 'salles', resultat.rows[0].id, null, resultat.rows[0]);
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER =====
router.put('/:id', async (req, res) => {
  const { nom, capacite, disponible } = req.body;
  const id = req.params.id;

  if (!nom || !capacite) {
    return res.status(400).json({ message: 'Nom et capacité sont obligatoires' });
  }

  try {
    const avant = await pool.query('SELECT * FROM salles WHERE id = $1 AND supprime = FALSE', [id]);
    if (avant.rows.length === 0) {
      return res.status(404).json({ message: 'Salle introuvable' });
    }

    const resultat = await pool.query(
      'UPDATE salles SET nom = $1, capacite = $2, disponible = $3 WHERE id = $4 RETURNING *',
      [nom, capacite, disponible, id]
    );
    await journaliser(req.user.id, 'modification', 'salles', id, avant.rows[0], resultat.rows[0]);
    res.json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== SUPPRIMER (logique) =====
router.delete('/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const resultat = await pool.query(
      'UPDATE salles SET supprime = TRUE WHERE id = $1 RETURNING *', [id]
    );
    await journaliser(req.user.id, 'suppression', 'salles', id, resultat.rows[0], null);
    res.json({ message: 'Salle supprimée' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;