const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();
const annee = process.env.ANNEE_SCOLAIRE;

router.use(verifierToken, autoriser('admin', 'enseignant'));

// Un enseignant ne peut gérer que les classes dont il est titulaire
async function peutGerer(user, classeId) {
  if (user.role === 'admin') return true;
  const r = await pool.query(
    'SELECT id FROM classes WHERE id = $1 AND enseignant_id = $2 AND supprime = FALSE',
    [classeId, user.id]
  );
  return r.rows.length > 0;
}

// ===== Classes et matières pour les menus déroulants =====
router.get('/options', async (req, res) => {
  let classes;
  if (req.user.role === 'admin') {
    classes = await pool.query(
      'SELECT id, niveau, section FROM classes WHERE supprime = FALSE AND annee_scolaire = $1 ORDER BY niveau, section',
      [annee]
    );
  } else {
    classes = await pool.query(
      'SELECT id, niveau, section FROM classes WHERE supprime = FALSE AND annee_scolaire = $1 AND enseignant_id = $2 ORDER BY niveau, section',
      [annee, req.user.id]
    );
  }
  const matieres = await pool.query('SELECT id, nom, coefficient, niveau FROM matieres WHERE supprime = FALSE ORDER BY nom');
  res.json({ classes: classes.rows, matieres: matieres.rows });
});

// ===== Liste des évaluations d'une classe =====
router.get('/evaluations', async (req, res) => {
  const classeId = req.query.classe_id;
  if (!(await peutGerer(req.user, classeId))) {
    return res.status(403).json({ message: 'Accès refusé à cette classe' });
  }
  const resultat = await pool.query(
    `SELECT ev.*, m.nom AS matiere, m.coefficient,
            (SELECT COUNT(*) FROM notes n WHERE n.evaluation_id = ev.id) AS nb_notes
     FROM evaluations ev
     JOIN matieres m ON m.id = ev.matiere_id
     WHERE ev.classe_id = $1 AND ev.supprime = FALSE
     ORDER BY ev.trimestre, ev.date_eval DESC`,
    [classeId]
  );
  res.json(resultat.rows);
});

// ===== Créer une évaluation =====
router.post('/evaluations', async (req, res) => {
  const { classe_id, matiere_id, titre, type, trimestre, date_eval } = req.body;

  if (!classe_id || !matiere_id || !titre || !type || !trimestre) {
    return res.status(400).json({ message: 'Tous les champs sont obligatoires' });
  }
  if (!(await peutGerer(req.user, classe_id))) {
    return res.status(403).json({ message: 'Accès refusé à cette classe' });
  }

  try {
    const resultat = await pool.query(
      `INSERT INTO evaluations (classe_id, matiere_id, enseignant_id, titre, type, trimestre, date_eval, annee_scolaire)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [classe_id, matiere_id, req.user.id, titre, type, trimestre, date_eval || null, annee]
    );
    await journaliser(req.user.id, 'ajout', 'evaluations', resultat.rows[0].id, null, resultat.rows[0]);
    res.status(201).json(resultat.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Supprimer une évaluation (logique) =====
router.delete('/evaluations/:id', async (req, res) => {
  const ev = await pool.query('SELECT * FROM evaluations WHERE id = $1', [req.params.id]);
  if (ev.rows.length === 0) return res.status(404).json({ message: 'Évaluation introuvable' });
  if (!(await peutGerer(req.user, ev.rows[0].classe_id))) {
    return res.status(403).json({ message: 'Accès refusé' });
  }
  await pool.query('UPDATE evaluations SET supprime = TRUE WHERE id = $1', [req.params.id]);
  await journaliser(req.user.id, 'suppression', 'evaluations', req.params.id, ev.rows[0], null);
  res.json({ message: 'Évaluation supprimée' });
});

// ===== Élèves de la classe avec leur note pour une évaluation =====
router.get('/evaluations/:id', async (req, res) => {
  const ev = await pool.query(
    `SELECT ev.*, m.nom AS matiere FROM evaluations ev
     JOIN matieres m ON m.id = ev.matiere_id WHERE ev.id = $1`,
    [req.params.id]
  );
  if (ev.rows.length === 0) return res.status(404).json({ message: 'Évaluation introuvable' });
  if (!(await peutGerer(req.user, ev.rows[0].classe_id))) {
    return res.status(403).json({ message: 'Accès refusé' });
  }

  const eleves = await pool.query(
    `SELECT e.id, e.nom, e.prenom, e.sexe, n.note
     FROM eleves e
     LEFT JOIN notes n ON n.eleve_id = e.id AND n.evaluation_id = $1
     WHERE e.classe_id = $2 AND e.supprime = FALSE
     ORDER BY e.nom, e.prenom`,
    [req.params.id, ev.rows[0].classe_id]
  );
  res.json({ evaluation: ev.rows[0], eleves: eleves.rows });
});

// ===== Enregistrer les notes (toute la classe en une fois) =====
router.put('/evaluations/:id/notes', async (req, res) => {
  const evaluationId = req.params.id;
  const notes = req.body.notes; // [{ eleve_id, note }, ...]

  const ev = await pool.query('SELECT * FROM evaluations WHERE id = $1', [evaluationId]);
  if (ev.rows.length === 0) return res.status(404).json({ message: 'Évaluation introuvable' });
  if (!(await peutGerer(req.user, ev.rows[0].classe_id))) {
    return res.status(403).json({ message: 'Accès refusé' });
  }

  // Vérifier toutes les notes avant d'enregistrer
  for (const n of notes) {
    if (n.note !== '' && n.note !== null && (Number(n.note) < 0 || Number(n.note) > 20)) {
      return res.status(400).json({ message: 'Chaque note doit être entre 0 et 20' });
    }
  }

  try {
    for (const n of notes) {
      if (n.note === '' || n.note === null) {
        // Note vide = on supprime la note existante
        await pool.query('DELETE FROM notes WHERE evaluation_id = $1 AND eleve_id = $2', [evaluationId, n.eleve_id]);
      } else {
        // Ajoute la note, ou la met à jour si elle existe déjà
        await pool.query(
          `INSERT INTO notes (evaluation_id, eleve_id, note, annee_scolaire)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (evaluation_id, eleve_id) DO UPDATE SET note = $3`,
          [evaluationId, n.eleve_id, n.note, annee]
        );
      }
    }
    await journaliser(req.user.id, 'modification', 'notes', evaluationId, null, { notes });
    res.json({ message: 'Notes enregistrées' });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Moyennes d'une classe pour un trimestre =====
router.get('/moyennes', async (req, res) => {
  const { classe_id, trimestre } = req.query;
  if (!(await peutGerer(req.user, classe_id))) {
    return res.status(403).json({ message: 'Accès refusé' });
  }

  // Moyenne de chaque élève dans chaque matière
  const r = await pool.query(
    `SELECT e.id AS eleve_id, e.prenom, e.nom, m.id AS matiere_id, m.nom AS matiere,
            m.coefficient, ROUND(AVG(n.note), 2) AS moyenne
     FROM eleves e
     JOIN notes n ON n.eleve_id = e.id
     JOIN evaluations ev ON ev.id = n.evaluation_id AND ev.supprime = FALSE
     JOIN matieres m ON m.id = ev.matiere_id
     WHERE e.classe_id = $1 AND ev.trimestre = $2 AND e.supprime = FALSE
     GROUP BY e.id, m.id
     ORDER BY e.nom, m.nom`,
    [classe_id, trimestre]
  );

  // Regrouper par élève et calculer la moyenne générale avec les coefficients
  const eleves = {};
  for (const ligne of r.rows) {
    if (!eleves[ligne.eleve_id]) {
      eleves[ligne.eleve_id] = { eleve_id: ligne.eleve_id, prenom: ligne.prenom, nom: ligne.nom, matieres: [] };
    }
    eleves[ligne.eleve_id].matieres.push({
      matiere: ligne.matiere,
      coefficient: Number(ligne.coefficient),
      moyenne: Number(ligne.moyenne)
    });
  }

  const resultat = Object.values(eleves).map((e) => {
    let total = 0;
    let totalCoef = 0;
    for (const m of e.matieres) {
      total += m.moyenne * m.coefficient;
      totalCoef += m.coefficient;
    }
    e.moyenne_generale = totalCoef > 0 ? Math.round((total / totalCoef) * 100) / 100 : null;
    return e;
  });

  // Classement par moyenne générale (rang)
  resultat.sort((a, b) => b.moyenne_generale - a.moyenne_generale);
  resultat.forEach((e, i) => (e.rang = i + 1));

  res.json(resultat);
});

module.exports = router;