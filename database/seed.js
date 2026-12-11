// Ajoute des comptes de démonstration dans la base
// Lancer avec : node database/seed.js
const bcrypt = require('bcryptjs');
const pool = require('../server/db');

async function seed() {
  try {
    // Mot de passe chiffré (le même pour tous : 123456)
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

    console.log('Comptes créés ! Mot de passe : 123456');
  } catch (err) {
    console.log('Erreur :', err.message);
  } finally {
    await pool.end(); // ferme la connexion à la fin
  }
}

seed();