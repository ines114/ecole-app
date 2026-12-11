// Enregistre une action dans la table journal (traçabilité demandée par le cahier)
const pool = require('./db');

async function journaliser(utilisateurId, action, tableNom, id, anciennes, nouvelles) {
  try {
    await pool.query(
      `INSERT INTO journal (utilisateur_id, action, table_nom, enregistrement_id, anciennes_valeurs, nouvelles_valeurs)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [utilisateurId, action, tableNom, id, anciennes || null, nouvelles || null]
    );
  } catch (err) {
    console.log('Erreur journal :', err.message);
  }
}

module.exports = journaliser;