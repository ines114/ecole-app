// Connexion à la base PostgreSQL
const { Pool, types } = require('pg');
require('dotenv').config();

// Les colonnes DATE sont renvoyées en texte "AAAA-MM-JJ" (évite le décalage de fuseau horaire)
types.setTypeParser(1082, (valeur) => valeur);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // SSL activé seulement si DB_SSL=true (hébergeur en ligne)
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

module.exports = pool;