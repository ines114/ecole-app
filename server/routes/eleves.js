const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();
const annee = process.env.ANNEE_SCOLAIRE;

// Admin et comptable/secrétariat gèrent les dossiers élèves
router.use(verifierToken, autoriser('admin', 'comptable'));

// Vérifie qu'il reste de la place dans la classe (contrôle des effectifs)
async function classePleine(classeId, eleveId) {
  if (!classeId) return false;
  const r = await pool.query(
    `SELECT c.capacite,
            (SELECT COUNT(*) FROM eleves e
             WHERE e.classe_id = c.id AND e.supprime = FALSE AND e.id <> $2) AS nb
     FROM classes c WHERE c.id = $1`,
    [classeId, eleveId || 0]
  );
  if (r.rows.length === 0) return false;
  return Number(r.rows[0].nb) >= r.rows[0].capacite;
}

// ===== LISTE =====
router.get('/', async (req, res) => {
  try {
    const resultat = await pool.query(
      `SELECT e.*, c.niveau || ' ' || c.section AS classe,
              p.prenom || ' ' || p.nom AS parent, p.telephone AS tel_parent
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       LEFT JOIN utilisateurs p ON p.id = e.parent_id
       WHERE e.supprime = FALSE AND e.statut = 'inscrit'
       ORDER BY e.nom, e.prenom`
    );
    res.json(resultat.rows);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Listes pour les menus déroulants du formulaire =====
router.get('/options', async (req, res) => {
  const classes = await pool.query(
    'SELECT id, niveau, section FROM classes WHERE supprime = FALSE AND annee_scolaire = $1 ORDER BY niveau, section',
    [annee]
  );
  const parents = await pool.query(
    "SELECT id, prenom, nom FROM utilisateurs WHERE role = 'parent' AND supprime = FALSE ORDER BY nom"
  );
  res.json({ classes: classes.rows, parents: parents.rows });
});

// ===== AJOUTER =====
router.post('/', async (req, res) => {
  const { nom, prenom, date_naissance, sexe, adresse, antecedents_medicaux, classe_id, parent_id } = req.body;

  if (!nom || !prenom || !date_naissance) {
    return res.status(400).json({ message: 'Nom, prénom et date de naissance sont obligatoires' });
  }

  try {
    if (await classePleine(classe_id)) {
      return res.status(400).json({ message: 'Cette classe est complète (capacité maximale atteinte)' });
    }

    const resultat = await pool.query(
      `INSERT INTO eleves (nom, prenom, date_naissance, sexe, adresse, antecedents_medicaux,
                           classe_id, parent_id, annee_entree, annee_scolaire)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) RETURNING *`,
      [nom, prenom, date_naissance, sexe || null, adresse, antecedents_medicaux,
       classe_id || null, parent_id || null, annee]
    );
    await journaliser(req.user.id, 'ajout', 'eleves', resultat.rows[0].id, null, resultat.rows[0]);
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER =====
router.put('/:id', async (req, res) => {
  const { nom, prenom, date_naissance, sexe, adresse, antecedents_medicaux, classe_id, parent_id } = req.body;
  const id = req.params.id;

  if (!nom || !prenom || !date_naissance) {
    return res.status(400).json({ message: 'Nom, prénom et date de naissance sont obligatoires' });
  }

  try {
    const avant = await pool.query('SELECT * FROM eleves WHERE id = $1 AND supprime = FALSE', [id]);
    if (avant.rows.length === 0) {
      return res.status(404).json({ message: 'Élève introuvable' });
    }

    // Contrôle des effectifs seulement si on change de classe
    if (classe_id && Number(classe_id) !== avant.rows[0].classe_id && await classePleine(classe_id, id)) {
      return res.status(400).json({ message: 'Cette classe est complète (capacité maximale atteinte)' });
    }

    const resultat = await pool.query(
      `UPDATE eleves SET nom = $1, prenom = $2, date_naissance = $3, sexe = $4, adresse = $5,
              antecedents_medicaux = $6, classe_id = $7, parent_id = $8
       WHERE id = $9 RETURNING *`,
      [nom, prenom, date_naissance, sexe || null, adresse, antecedents_medicaux,
       classe_id || null, parent_id || null, id]
    );
    await journaliser(req.user.id, 'modification', 'eleves', id, avant.rows[0], resultat.rows[0]);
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
      'UPDATE eleves SET supprime = TRUE WHERE id = $1 RETURNING *', [id]
    );
    await journaliser(req.user.id, 'suppression', 'eleves', id, resultat.rows[0], null);
    res.json({ message: 'Élève supprimé' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;