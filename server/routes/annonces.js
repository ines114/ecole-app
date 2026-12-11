const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();

router.use(verifierToken);

// ===== LISTE : chacun voit les annonces de sa cible =====
router.get('/', async (req, res) => {
  const role = req.user.role;
  const gestion = role === 'admin' || role === 'comptable';

  const r = await pool.query(
    `SELECT a.*, u.prenom || ' ' || u.nom AS auteur, c.titre AS titre_corrige
     FROM annonces a
     JOIN utilisateurs u ON u.id = a.auteur_id
     LEFT JOIN annonces c ON c.id = a.corrige_id
     WHERE $1 = TRUE OR a.cible = 'tous' OR a.cible = $2
     ORDER BY a.publie_le DESC`,
    [gestion, role]
  );
  res.json(r.rows);
});

// ===== PUBLIER une annonce (administration seulement) =====
router.post('/', autoriser('admin'), async (req, res) => {
  const { titre, contenu, cible, corrige_id } = req.body;

  if (!titre || !contenu) {
    return res.status(400).json({ message: 'Titre et contenu sont obligatoires' });
  }

  try {
    const r = await pool.query(
      `INSERT INTO annonces (auteur_id, titre, contenu, cible, corrige_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, titre, contenu, cible || 'tous', corrige_id || null]
    );
    await journaliser(req.user.id, 'ajout', 'annonces', r.rows[0].id, null, r.rows[0]);
    res.status(201).json(r.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Règle d'immuabilité : pas de modification ni de suppression =====
router.put('/:id', (req, res) => {
  res.status(403).json({ message: 'Une annonce publiée ne peut pas être modifiée. Publiez une annonce corrective.' });
});

router.delete('/:id', (req, res) => {
  res.status(403).json({ message: 'Une annonce publiée ne peut pas être supprimée. Publiez une annonce corrective.' });
});

module.exports = router;