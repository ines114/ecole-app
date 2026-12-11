const express = require('express');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken } = require('../middleware/auth');

const router = express.Router();

router.use(verifierToken);

// ===== Qui a le droit d'écrire à qui ? (RBAC du cahier, chapitre 10.2) =====
async function destinatairesAutorises(user) {
  let r;
  if (user.role === 'admin' || user.role === 'comptable') {
    // Administration -> parents, élèves et enseignants
    r = await pool.query(
      `SELECT id, prenom, nom, role FROM utilisateurs
       WHERE role IN ('parent', 'eleve', 'enseignant') AND supprime = FALSE AND actif = TRUE
       ORDER BY role, nom`
    );
  } else if (user.role === 'enseignant') {
    // Enseignant -> parents de SES élèves + administration
    r = await pool.query(
      `SELECT DISTINCT u.id, u.prenom, u.nom, u.role FROM utilisateurs u
       WHERE u.supprime = FALSE AND (
         u.role = 'admin' OR
         u.id IN (SELECT e.parent_id FROM eleves e
                  JOIN classes c ON c.id = e.classe_id
                  WHERE c.enseignant_id = $1 AND e.supprime = FALSE)
       ) ORDER BY u.role, u.nom`,
      [user.id]
    );
  } else if (user.role === 'parent') {
    // Parent -> enseignants de SES enfants + administration
    r = await pool.query(
      `SELECT DISTINCT u.id, u.prenom, u.nom, u.role FROM utilisateurs u
       WHERE u.supprime = FALSE AND (
         u.role IN ('admin', 'comptable') OR
         u.id IN (SELECT c.enseignant_id FROM eleves e
                  JOIN classes c ON c.id = e.classe_id
                  WHERE e.parent_id = $1 AND e.supprime = FALSE)
       ) ORDER BY u.role, u.nom`,
      [user.id]
    );
  } else {
    // Élève -> administration seulement
    r = await pool.query(
      "SELECT id, prenom, nom, role FROM utilisateurs WHERE role = 'admin' AND supprime = FALSE"
    );
  }
  return r.rows;
}

// Liste des destinataires possibles (pour le formulaire)
router.get('/destinataires', async (req, res) => {
  res.json(await destinatairesAutorises(req.user));
});

// Nombre de messages non lus (pour la cloche)
router.get('/non-lus', async (req, res) => {
  const r = await pool.query(
    `SELECT COUNT(*) FROM messages
     WHERE destinataire_id = $1 AND lu = FALSE AND brouillon = FALSE AND masque_destinataire = FALSE`,
    [req.user.id]
  );
  res.json({ nombre: Number(r.rows[0].count) });
});

// ===== Boîtes : reçus / envoyés / brouillons =====
router.get('/', async (req, res) => {
  const boite = req.query.boite || 'recus';
  let sql;
  if (boite === 'envoyes') {
    sql = `SELECT m.*, u.prenom || ' ' || u.nom AS correspondant, u.role AS role_correspondant
           FROM messages m JOIN utilisateurs u ON u.id = m.destinataire_id
           WHERE m.expediteur_id = $1 AND m.brouillon = FALSE ORDER BY m.envoye_le DESC`;
  } else if (boite === 'brouillons') {
    sql = `SELECT m.*, u.prenom || ' ' || u.nom AS correspondant, u.role AS role_correspondant
           FROM messages m JOIN utilisateurs u ON u.id = m.destinataire_id
           WHERE m.expediteur_id = $1 AND m.brouillon = TRUE ORDER BY m.envoye_le DESC`;
  } else {
    sql = `SELECT m.*, u.prenom || ' ' || u.nom AS correspondant, u.role AS role_correspondant
           FROM messages m JOIN utilisateurs u ON u.id = m.expediteur_id
           WHERE m.destinataire_id = $1 AND m.brouillon = FALSE AND m.masque_destinataire = FALSE
           ORDER BY m.envoye_le DESC`;
  }
  const r = await pool.query(sql, [req.user.id]);
  res.json(r.rows);
});

// ===== Lire un message (+ journalisation de l'accès) =====
router.get('/:id', async (req, res) => {
  const r = await pool.query('SELECT * FROM messages WHERE id = $1', [req.params.id]);
  const m = r.rows[0];
  // Seuls l'expéditeur et le destinataire peuvent lire le message
  if (!m || (m.expediteur_id !== req.user.id && m.destinataire_id !== req.user.id)) {
    return res.status(404).json({ message: 'Message introuvable' });
  }
  // Le destinataire qui ouvre le message le marque comme lu
  if (m.destinataire_id === req.user.id && !m.lu) {
    await pool.query('UPDATE messages SET lu = TRUE WHERE id = $1', [m.id]);
  }
  // Traçabilité : qui a consulté quoi et quand (chapitre 10.5)
  await journaliser(req.user.id, 'consultation', 'messages', m.id);
  res.json(m);
});

// ===== Créer : envoyer OU enregistrer en brouillon =====
router.post('/', async (req, res) => {
  const { destinataire_id, objet, corps, brouillon } = req.body;

  if (!destinataire_id || !objet || !corps) {
    return res.status(400).json({ message: 'Destinataire, objet et message sont obligatoires' });
  }

  // Vérifier que le rôle autorise ce destinataire (RBAC)
  const autorises = await destinatairesAutorises(req.user);
  if (!autorises.some((d) => d.id === Number(destinataire_id))) {
    return res.status(403).json({ message: 'Vous n\'êtes pas autorisé à écrire à ce destinataire' });
  }

  try {
    const r = await pool.query(
      `INSERT INTO messages (expediteur_id, destinataire_id, objet, corps, brouillon)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, destinataire_id, objet, corps, brouillon === true]
    );
    await journaliser(req.user.id, brouillon ? 'brouillon' : 'envoi_message', 'messages', r.rows[0].id, null, r.rows[0]);
    res.status(201).json(r.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== Modifier un BROUILLON (et éventuellement l'envoyer) =====
router.put('/:id', async (req, res) => {
  const { destinataire_id, objet, corps, brouillon } = req.body;
  const r = await pool.query('SELECT * FROM messages WHERE id = $1 AND expediteur_id = $2', [req.params.id, req.user.id]);
  const m = r.rows[0];
  if (!m) return res.status(404).json({ message: 'Message introuvable' });

  // Règle d'immuabilité : un message envoyé ne peut plus être modifié
  if (!m.brouillon) {
    return res.status(403).json({ message: 'Un message envoyé ne peut pas être modifié' });
  }

  const autorises = await destinatairesAutorises(req.user);
  if (!autorises.some((d) => d.id === Number(destinataire_id))) {
    return res.status(403).json({ message: 'Destinataire non autorisé' });
  }

  const maj = await pool.query(
    `UPDATE messages SET destinataire_id = $1, objet = $2, corps = $3, brouillon = $4, envoye_le = NOW()
     WHERE id = $5 RETURNING *`,
    [destinataire_id, objet, corps, brouillon === true, m.id]
  );
  await journaliser(req.user.id, brouillon ? 'modification' : 'envoi_message', 'messages', m.id, m, maj.rows[0]);
  res.json(maj.rows[0]);
});

// ===== Supprimer =====
router.delete('/:id', async (req, res) => {
  const r = await pool.query('SELECT * FROM messages WHERE id = $1', [req.params.id]);
  const m = r.rows[0];
  if (!m) return res.status(404).json({ message: 'Message introuvable' });

  // 1. Brouillon de l'expéditeur : suppression libre
  if (m.expediteur_id === req.user.id && m.brouillon) {
    await pool.query('DELETE FROM messages WHERE id = $1', [m.id]);
    await journaliser(req.user.id, 'suppression', 'messages', m.id, m, null);
    return res.json({ message: 'Brouillon supprimé' });
  }

  // 2. Destinataire : on masque seulement le message dans SA boîte (suppression logique)
  if (m.destinataire_id === req.user.id) {
    await pool.query('UPDATE messages SET masque_destinataire = TRUE WHERE id = $1', [m.id]);
    await journaliser(req.user.id, 'masquage', 'messages', m.id);
    return res.json({ message: 'Message retiré de votre boîte' });
  }

  // 3. Expéditeur d'un message déjà envoyé : interdit (immuabilité)
  return res.status(403).json({ message: 'Un message envoyé ne peut pas être supprimé' });
});

module.exports = router;