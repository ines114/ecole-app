// Initialise la base au premier démarrage (tables + comptes de démonstration)
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');

async function initBase() {
  // La base est-elle déjà prête ? (la table utilisateurs existe-t-elle ?)
  const r = await pool.query("SELECT to_regclass('public.utilisateurs') AS existe");
  if (r.rows[0].existe) {
    console.log('Base de données déjà initialisée');
    return;
  }

  console.log('Première utilisation : création des tables...');

  // 1. Créer toutes les tables à partir de schema.sql
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
  await pool.query(sql);

  // 2. Comptes de démonstration (mot de passe : 123456)
  const mdp = await bcrypt.hash('123456', 10);
  const comptes = [
    ['Ben Salah', 'Amira', 'admin@ecole.tn', 'admin'],
    ['Trabelsi', 'Mohamed', 'enseignant@ecole.tn', 'enseignant'],
    ['Jlassi', 'Karim', 'parent@ecole.tn', 'parent'],
    ['Jlassi', 'Yassine', 'eleve@ecole.tn', 'eleve'],
    ['Mansour', 'Leila', 'comptable@ecole.tn', 'comptable']
  ];
  for (const c of comptes) {
    await pool.query(
      'INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, role) VALUES ($1, $2, $3, $4, $5)',
      [c[0], c[1], c[2], mdp, c[3]]
    );
  }

  // 3. Grille tarifaire de l'année
  const annee = process.env.ANNEE_SCOLAIRE || '2026-2027';
  await pool.query(
    `INSERT INTO tarifs (libelle, montant, annee_scolaire) VALUES
     ('Frais d''inscription', 150, $1), ('Tranche 1 (septembre)', 600, $1),
     ('Tranche 2 (janvier)', 600, $1), ('Tranche 3 (avril)', 600, $1)`,
    [annee]
  );

  console.log('Base initialisée. Connexion : admin@ecole.tn / 123456');
}

module.exports = initBase;