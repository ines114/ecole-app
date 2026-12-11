const express = require('express');
const PDFDocument = require('pdfkit');
const pool = require('../db');
const { verifierToken } = require('../middleware/auth');

const router = express.Router();

router.use(verifierToken);

// Vérifie qui a le droit de voir le bulletin d'un élève
async function peutVoir(user, eleve) {
  if (user.role === 'admin') return true;
  if (user.role === 'parent') return eleve.parent_id === user.id;          // ses enfants uniquement
  if (user.role === 'eleve') return eleve.utilisateur_id === user.id;      // son propre bulletin
  if (user.role === 'enseignant') {
    const r = await pool.query('SELECT id FROM classes WHERE id = $1 AND enseignant_id = $2', [eleve.classe_id, user.id]);
    return r.rows.length > 0;
  }
  return false;
}

// Calcule les moyennes d'un élève pour un trimestre
async function calculerMoyennes(eleveId, trimestre) {
  const r = await pool.query(
    `SELECT m.nom AS matiere, m.coefficient, ROUND(AVG(n.note), 2) AS moyenne
     FROM notes n
     JOIN evaluations ev ON ev.id = n.evaluation_id AND ev.supprime = FALSE
     JOIN matieres m ON m.id = ev.matiere_id
     WHERE n.eleve_id = $1 AND ev.trimestre = $2
     GROUP BY m.id ORDER BY m.nom`,
    [eleveId, trimestre]
  );
  let total = 0;
  let totalCoef = 0;
  const matieres = r.rows.map((l) => {
    const moy = Number(l.moyenne);
    const coef = Number(l.coefficient);
    total += moy * coef;
    totalCoef += coef;
    return { matiere: l.matiere, coefficient: coef, moyenne: moy };
  });
  const generale = totalCoef > 0 ? Math.round((total / totalCoef) * 100) / 100 : null;
  return { matieres, generale };
}

// Appréciation selon la moyenne
function appreciation(moy) {
  if (moy === null) return '—';
  if (moy >= 16) return 'Excellent travail, félicitations !';
  if (moy >= 14) return 'Très bon trimestre.';
  if (moy >= 12) return 'Bon travail, continue ainsi.';
  if (moy >= 10) return 'Résultats passables, peut mieux faire.';
  return 'Résultats insuffisants, des efforts sont nécessaires.';
}

// ===== Enfants du parent (ou l'élève lui-même) avec leurs moyennes =====
router.get('/mes-enfants', async (req, res) => {
  const trimestre = req.query.trimestre || 1;
  let eleves;
  if (req.user.role === 'parent') {
    eleves = await pool.query(
      `SELECT e.*, c.niveau || ' ' || c.section AS classe FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.parent_id = $1 AND e.supprime = FALSE`, [req.user.id]);
  } else if (req.user.role === 'eleve') {
    eleves = await pool.query(
      `SELECT e.*, c.niveau || ' ' || c.section AS classe FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.utilisateur_id = $1 AND e.supprime = FALSE`, [req.user.id]);
  } else {
    return res.status(403).json({ message: 'Réservé aux parents et élèves' });
  }

  const resultat = [];
  for (const e of eleves.rows) {
    const moy = await calculerMoyennes(e.id, trimestre);
    resultat.push({ id: e.id, prenom: e.prenom, nom: e.nom, classe: e.classe, ...moy });
  }
  res.json(resultat);
});

// ===== Télécharger le bulletin PDF =====
router.get('/:eleveId/:trimestre', async (req, res) => {
  const { eleveId, trimestre } = req.params;

  const r = await pool.query(
    `SELECT e.*, c.niveau || ' ' || c.section AS classe,
            p.prenom || ' ' || p.nom AS parent
     FROM eleves e
     LEFT JOIN classes c ON c.id = e.classe_id
     LEFT JOIN utilisateurs p ON p.id = e.parent_id
     WHERE e.id = $1 AND e.supprime = FALSE`, [eleveId]);
  const eleve = r.rows[0];

  if (!eleve) return res.status(404).json({ message: 'Élève introuvable' });
  if (!(await peutVoir(req.user, eleve))) return res.status(403).json({ message: 'Accès refusé' });

  const { matieres, generale } = await calculerMoyennes(eleveId, trimestre);

  // ----- Création du PDF -----
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=bulletin-${eleve.nom}-T${trimestre}.pdf`);
  doc.pipe(res);

  const violet = '#4f46e5';

  // En-tête violet
  doc.rect(0, 0, doc.page.width, 110).fill(violet);
  doc.fillColor('white').fontSize(22).text('École Aboukacem Chebbi', 50, 35);
  doc.fontSize(12).text(`Bulletin scolaire — Trimestre ${trimestre} — Année ${process.env.ANNEE_SCOLAIRE}`, 50, 68);

  // Informations de l'élève
  doc.fillColor('#1f2937').fontSize(12);
  doc.text(`Élève : ${eleve.prenom} ${eleve.nom}`, 50, 140);
  doc.text(`Classe : ${eleve.classe || 'Non affecté'}`, 50, 160);
  doc.text(`Date de naissance : ${eleve.date_naissance.split('-').reverse().join('/')}`, 300, 140);
  doc.text(`Parent / tuteur : ${eleve.parent || '—'}`, 300, 160);

  // Tableau des notes
  let y = 210;
  doc.rect(50, y, 495, 28).fill('#eef2ff');
  doc.fillColor(violet).fontSize(11);
  doc.text('Matière', 60, y + 9);
  doc.text('Coefficient', 280, y + 9);
  doc.text('Moyenne / 20', 420, y + 9);
  y += 28;

  doc.fillColor('#1f2937');
  if (matieres.length === 0) {
    doc.text('Aucune note pour ce trimestre.', 60, y + 12);
    y += 40;
  }
  for (const m of matieres) {
    doc.text(m.matiere, 60, y + 10);
    doc.text(String(m.coefficient), 280, y + 10);
    doc.text(m.moyenne.toFixed(2), 420, y + 10);
    y += 30;
    doc.moveTo(50, y).lineTo(545, y).strokeColor('#e5e7eb').stroke();
  }

  // Moyenne générale
  y += 20;
  doc.rect(50, y, 495, 45).fill(violet);
  doc.fillColor('white').fontSize(15);
  doc.text(`Moyenne générale : ${generale !== null ? generale.toFixed(2) : '—'} / 20`, 60, y + 14);

  // Appréciation
  y += 70;
  doc.fillColor('#1f2937').fontSize(12).text('Appréciation :', 50, y);
  doc.fillColor('#6b7280').text(appreciation(generale), 50, y + 20);

  // Pied de page
  doc.fillColor('#9ca3af').fontSize(9)
     .text(`Document généré le ${new Date().toLocaleDateString('fr-FR')}`, 50, 780);

  doc.end();
});

module.exports = router;