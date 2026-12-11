const express = require('express');
const PDFDocument = require('pdfkit');
const pool = require('../db');
const journaliser = require('../journal');
const { verifierToken, autoriser } = require('../middleware/auth');

const router = express.Router();
const annee = process.env.ANNEE_SCOLAIRE;

const nomsModes = { especes: 'Espèces', virement: 'Virement', mobile: 'Mobile money' };

router.use(verifierToken);

// Total à payer pour l'année (somme de la grille tarifaire)
async function totalAnnuel() {
  const r = await pool.query(
    'SELECT COALESCE(SUM(montant), 0) AS total FROM tarifs WHERE annee_scolaire = $1 AND supprime = FALSE', [annee]
  );
  return Number(r.rows[0].total);
}

// Total déjà payé par un élève
async function totalPaye(eleveId) {
  const r = await pool.query(
    'SELECT COALESCE(SUM(montant), 0) AS total FROM paiements WHERE eleve_id = $1 AND annee_scolaire = $2 AND supprime = FALSE',
    [eleveId, annee]
  );
  return Number(r.rows[0].total);
}

// ===== Grille tarifaire + liste des élèves (pour le formulaire) =====
router.get('/options', autoriser('admin', 'comptable'), async (req, res) => {
  const tarifs = await pool.query('SELECT * FROM tarifs WHERE annee_scolaire = $1 AND supprime = FALSE ORDER BY id', [annee]);
  const eleves = await pool.query(
    `SELECT e.id, e.prenom, e.nom, c.niveau || ' ' || c.section AS classe
     FROM eleves e LEFT JOIN classes c ON c.id = e.classe_id
     WHERE e.supprime = FALSE AND e.statut = 'inscrit' ORDER BY e.nom, e.prenom`
  );
  res.json({ tarifs: tarifs.rows, eleves: eleves.rows, total: await totalAnnuel() });
});

// ===== Situation financière de chaque élève (soldes / impayés) =====
router.get('/soldes', autoriser('admin', 'comptable', 'parent'), async (req, res) => {
  const total = await totalAnnuel();
  let filtre = '';
  const params = [annee];
  if (req.user.role === 'parent') {
    filtre = 'AND e.parent_id = $2';
    params.push(req.user.id);
  }
  const r = await pool.query(
    `SELECT e.id, e.prenom, e.nom, c.niveau || ' ' || c.section AS classe,
            p.prenom || ' ' || p.nom AS parent,
            COALESCE((SELECT SUM(montant) FROM paiements pa
                      WHERE pa.eleve_id = e.id AND pa.annee_scolaire = $1 AND pa.supprime = FALSE), 0) AS paye
     FROM eleves e
     LEFT JOIN classes c ON c.id = e.classe_id
     LEFT JOIN utilisateurs p ON p.id = e.parent_id
     WHERE e.supprime = FALSE AND e.statut = 'inscrit' ${filtre}
     ORDER BY e.nom, e.prenom`,
    params
  );
  const soldes = r.rows.map((e) => ({
    ...e,
    paye: Number(e.paye),
    total,
    reste: Math.max(total - Number(e.paye), 0)
  }));
  res.json(soldes);
});

// ===== Historique des paiements =====
router.get('/', autoriser('admin', 'comptable', 'parent'), async (req, res) => {
  let filtre = '';
  const params = [annee];
  if (req.user.role === 'parent') {
    filtre = 'AND e.parent_id = $2';
    params.push(req.user.id);
  }
  const r = await pool.query(
    `SELECT pa.*, e.prenom, e.nom
     FROM paiements pa JOIN eleves e ON e.id = pa.eleve_id
     WHERE pa.supprime = FALSE AND pa.annee_scolaire = $1 ${filtre}
     ORDER BY pa.date_paiement DESC, pa.id DESC`,
    params
  );
  res.json(r.rows);
});

// ===== AJOUTER un paiement + message automatique au parent =====
router.post('/', autoriser('admin', 'comptable'), async (req, res) => {
  const { eleve_id, montant, mode, date_paiement, remarque } = req.body;

  if (!eleve_id || !montant || !mode) {
    return res.status(400).json({ message: 'Élève, montant et mode de paiement sont obligatoires' });
  }
  if (Number(montant) <= 0) {
    return res.status(400).json({ message: 'Le montant doit être supérieur à 0' });
  }

  try {
    // 1. Enregistrer le paiement
    const r = await pool.query(
      `INSERT INTO paiements (eleve_id, montant, mode, date_paiement, remarque, saisi_par, annee_scolaire)
       VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE), $5, $6, $7) RETURNING *`,
      [eleve_id, montant, mode, date_paiement || null, remarque, req.user.id, annee]
    );
    const paiement = r.rows[0];
    await journaliser(req.user.id, 'ajout', 'paiements', paiement.id, null, paiement);

    // 2. Calculer le nouveau solde restant
    const reste = Math.max((await totalAnnuel()) - (await totalPaye(eleve_id)), 0);

    // 3. Envoyer automatiquement un message au parent
    const e = await pool.query('SELECT prenom, nom, parent_id FROM eleves WHERE id = $1', [eleve_id]);
    const eleve = e.rows[0];
    let messageEnvoye = false;

    if (eleve.parent_id) {
      const corps =
        `Bonjour,\n\nNous confirmons la réception du paiement pour ${eleve.prenom} ${eleve.nom} :\n\n` +
        `• Montant payé : ${Number(montant).toFixed(3)} DT\n` +
        `• Date : ${paiement.date_paiement.split('-').reverse().join('/')}\n` +
        `• Mode de paiement : ${nomsModes[mode]}\n` +
        `• Nouveau solde restant : ${reste.toFixed(3)} DT\n\n` +
        `Vous pouvez télécharger le reçu depuis le lien ci-dessous.\n\nCordialement,\nLa comptabilité de l'école`;

      const m = await pool.query(
        `INSERT INTO messages (expediteur_id, destinataire_id, eleve_id, objet, corps, lien)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [req.user.id, eleve.parent_id, eleve_id, 'Confirmation de paiement - ' + eleve.prenom,
         corps, '/paiements/' + paiement.id + '/recu']
      );

      // 4. Journaliser l'envoi du message (date, destinataire, statut)
      await journaliser(req.user.id, 'envoi_message', 'messages', m.rows[0].id, null,
        { destinataire_id: eleve.parent_id, paiement_id: paiement.id, statut: 'envoyé' });
      messageEnvoye = true;
    }

    res.status(201).json({ paiement, reste, messageEnvoye });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== MODIFIER un paiement =====
router.put('/:id', autoriser('admin', 'comptable'), async (req, res) => {
  const { montant, mode, date_paiement, remarque } = req.body;
  const id = req.params.id;

  if (!montant || !mode || Number(montant) <= 0) {
    return res.status(400).json({ message: 'Montant (supérieur à 0) et mode sont obligatoires' });
  }

  try {
    const avant = await pool.query('SELECT * FROM paiements WHERE id = $1 AND supprime = FALSE', [id]);
    if (avant.rows.length === 0) return res.status(404).json({ message: 'Paiement introuvable' });

    const r = await pool.query(
      `UPDATE paiements SET montant = $1, mode = $2, date_paiement = $3, remarque = $4
       WHERE id = $5 RETURNING *`,
      [montant, mode, date_paiement, remarque, id]
    );
    await journaliser(req.user.id, 'modification', 'paiements', id, avant.rows[0], r.rows[0]);
    res.json(r.rows[0]);
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ===== SUPPRIMER un paiement (logique) =====
router.delete('/:id', autoriser('admin', 'comptable'), async (req, res) => {
  const r = await pool.query('UPDATE paiements SET supprime = TRUE WHERE id = $1 RETURNING *', [req.params.id]);
  await journaliser(req.user.id, 'suppression', 'paiements', req.params.id, r.rows[0], null);
  res.json({ message: 'Paiement supprimé' });
});

// ===== REÇU PDF =====
router.get('/:id/recu', autoriser('admin', 'comptable', 'parent'), async (req, res) => {
  const r = await pool.query(
    `SELECT pa.*, e.prenom, e.nom, e.parent_id, c.niveau || ' ' || c.section AS classe,
            p.prenom || ' ' || p.nom AS parent
     FROM paiements pa
     JOIN eleves e ON e.id = pa.eleve_id
     LEFT JOIN classes c ON c.id = e.classe_id
     LEFT JOIN utilisateurs p ON p.id = e.parent_id
     WHERE pa.id = $1 AND pa.supprime = FALSE`,
    [req.params.id]
  );
  const pa = r.rows[0];
  if (!pa) return res.status(404).json({ message: 'Paiement introuvable' });

  // Un parent ne peut voir que les reçus de ses enfants
  if (req.user.role === 'parent' && pa.parent_id !== req.user.id) {
    return res.status(403).json({ message: 'Accès refusé' });
  }

  const reste = Math.max((await totalAnnuel()) - (await totalPaye(pa.eleve_id)), 0);
  const numero = 'REC-' + String(pa.id).padStart(5, '0');

  const doc = new PDFDocument({ size: 'A5', margin: 40 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=recu-${numero}.pdf`);
  doc.pipe(res);

  const violet = '#4f46e5';
  doc.rect(0, 0, doc.page.width, 90).fill(violet);
  doc.fillColor('white').fontSize(18).text('École Aboukacem Chebbi', 40, 28);
  doc.fontSize(11).text('Reçu de paiement  —  N° ' + numero, 40, 56);

  doc.fillColor('#1f2937').fontSize(11);
  let y = 115;
  const ligne = (titre, valeur) => {
    doc.fillColor('#6b7280').text(titre, 40, y);
    doc.fillColor('#1f2937').text(valeur, 190, y);
    y += 24;
  };
  ligne('Élève :', `${pa.prenom} ${pa.nom}`);
  ligne('Classe :', pa.classe || '—');
  ligne('Parent / tuteur :', pa.parent || '—');
  ligne('Date du paiement :', pa.date_paiement.split('-').reverse().join('/'));
  ligne('Mode de paiement :', nomsModes[pa.mode]);
  if (pa.remarque) ligne('Remarque :', pa.remarque);

  y += 10;
  doc.rect(40, y, doc.page.width - 80, 40).fill(violet);
  doc.fillColor('white').fontSize(14).text(`Montant payé : ${Number(pa.montant).toFixed(3)} DT`, 55, y + 13);

  y += 60;
  doc.fillColor('#1f2937').fontSize(11).text(`Solde restant pour l'année : ${reste.toFixed(3)} DT`, 40, y);

  doc.fillColor('#9ca3af').fontSize(8)
     .text(`Reçu généré le ${new Date().toLocaleDateString('fr-FR')} — Année scolaire ${annee}`, 40, doc.page.height - 50);
  doc.end();
});

module.exports = router;