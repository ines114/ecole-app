const express = require('express');
const pool = require('../db');
const { verifierToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard : chiffres du tableau de bord selon le rôle
router.get('/', verifierToken, async (req, res) => {
  const annee = process.env.ANNEE_SCOLAIRE;
  const user = req.user;
  let stats = {};

  try {
    if (user.role === 'admin' || user.role === 'comptable') {
      const eleves = await pool.query(
        'SELECT COUNT(*) FROM eleves WHERE supprime = FALSE AND annee_scolaire = $1', [annee]);
      const enseignants = await pool.query(
        "SELECT COUNT(*) FROM utilisateurs WHERE role = 'enseignant' AND supprime = FALSE");
      const classes = await pool.query(
        'SELECT COUNT(*) FROM classes WHERE supprime = FALSE AND annee_scolaire = $1', [annee]);
      const matieres = await pool.query(
        'SELECT COUNT(*) FROM matieres WHERE supprime = FALSE');

      stats = {
        eleves: Number(eleves.rows[0].count),
        enseignants: Number(enseignants.rows[0].count),
        classes: Number(classes.rows[0].count),
        matieres: Number(matieres.rows[0].count)
      };
    }

    if (user.role === 'enseignant') {
      const classes = await pool.query(
        'SELECT COUNT(*) FROM classes WHERE enseignant_id = $1 AND supprime = FALSE', [user.id]);
      stats = { classes: Number(classes.rows[0].count) };
    }

    if (user.role === 'parent') {
      const enfants = await pool.query(
        'SELECT COUNT(*) FROM eleves WHERE parent_id = $1 AND supprime = FALSE', [user.id]);
      stats = { enfants: Number(enfants.rows[0].count) };
    }

    res.json({ stats, anneeScolaire: annee });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;