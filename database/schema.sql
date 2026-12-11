-- Utilisateurs : admin, enseignant, parent, eleve, comptable
CREATE TABLE utilisateurs (
    id            SERIAL PRIMARY KEY,
    nom           VARCHAR(50)  NOT NULL,
    prenom        VARCHAR(50)  NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    mot_de_passe  VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('admin','enseignant','parent','eleve','comptable')),
    telephone     VARCHAR(20),
    specialite    VARCHAR(100),
    actif         BOOLEAN DEFAULT TRUE,
    supprime      BOOLEAN DEFAULT FALSE,
    cree_le       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE classes (
    id              SERIAL PRIMARY KEY,
    niveau          VARCHAR(20) NOT NULL,      -- CP, CE1, CE2, CM1, CM2
    section         VARCHAR(10) NOT NULL,      -- A, B ...
    capacite        INT NOT NULL DEFAULT 30,
    enseignant_id   INT REFERENCES utilisateurs(id),
    annee_scolaire  VARCHAR(9) NOT NULL,       -- ex : 2026-2027
    supprime        BOOLEAN DEFAULT FALSE
);

CREATE TABLE matieres (
    id           SERIAL PRIMARY KEY,
    nom          VARCHAR(100) NOT NULL,
    coefficient  NUMERIC(3,1) NOT NULL DEFAULT 1,
    niveau       VARCHAR(20) NOT NULL,
    supprime     BOOLEAN DEFAULT FALSE
);

CREATE TABLE salles (
    id          SERIAL PRIMARY KEY,
    nom         VARCHAR(50) NOT NULL,
    capacite    INT NOT NULL DEFAULT 30,
    disponible  BOOLEAN DEFAULT TRUE,
    supprime    BOOLEAN DEFAULT FALSE
);

CREATE TABLE eleves (
    id                    SERIAL PRIMARY KEY,
    utilisateur_id        INT REFERENCES utilisateurs(id),
    parent_id             INT REFERENCES utilisateurs(id),
    classe_id             INT REFERENCES classes(id),
    nom                   VARCHAR(50) NOT NULL,
    prenom                VARCHAR(50) NOT NULL,
    date_naissance        DATE NOT NULL,
    sexe                  CHAR(1) CHECK (sexe IN ('M','F')),
    adresse               VARCHAR(200),
    photo                 VARCHAR(255),
    antecedents_medicaux  TEXT,
    annee_entree          VARCHAR(9),
    statut                VARCHAR(20) DEFAULT 'inscrit' CHECK (statut IN ('pre-inscrit','inscrit','refuse')),
    annee_scolaire        VARCHAR(9) NOT NULL,
    supprime              BOOLEAN DEFAULT FALSE
);

-- Journal : garde la trace des ajouts, modifications et suppressions
CREATE TABLE journal (
    id                  SERIAL PRIMARY KEY,
    utilisateur_id      INT REFERENCES utilisateurs(id),
    action              VARCHAR(20) NOT NULL,
    table_nom           VARCHAR(50),
    enregistrement_id   INT,
    anciennes_valeurs   JSONB,
    nouvelles_valeurs   JSONB,
    date_action         TIMESTAMP DEFAULT NOW()
);
-- Évaluation : un contrôle ou un examen, dans une classe et une matière
CREATE TABLE evaluations (
    id              SERIAL PRIMARY KEY,
    classe_id       INT NOT NULL REFERENCES classes(id),
    matiere_id      INT NOT NULL REFERENCES matieres(id),
    enseignant_id   INT REFERENCES utilisateurs(id),
    titre           VARCHAR(100) NOT NULL,
    type            VARCHAR(20) NOT NULL CHECK (type IN ('controle','examen')),
    trimestre       INT NOT NULL CHECK (trimestre BETWEEN 1 AND 3),
    date_eval       DATE,
    annee_scolaire  VARCHAR(9) NOT NULL,
    supprime        BOOLEAN DEFAULT FALSE
);

-- Note d'un élève pour une évaluation
CREATE TABLE notes (
    id              SERIAL PRIMARY KEY,
    evaluation_id   INT NOT NULL REFERENCES evaluations(id),
    eleve_id        INT NOT NULL REFERENCES eleves(id),
    note            NUMERIC(4,2) CHECK (note BETWEEN 0 AND 20),
    annee_scolaire  VARCHAR(9) NOT NULL,
    UNIQUE (evaluation_id, eleve_id)
);
-- Grille tarifaire par année scolaire
CREATE TABLE tarifs (
    id              SERIAL PRIMARY KEY,
    libelle         VARCHAR(100) NOT NULL,
    montant         NUMERIC(10,3) NOT NULL CHECK (montant > 0),
    annee_scolaire  VARCHAR(9) NOT NULL,
    supprime        BOOLEAN DEFAULT FALSE
);

-- Paiements des élèves
CREATE TABLE paiements (
    id              SERIAL PRIMARY KEY,
    eleve_id        INT NOT NULL REFERENCES eleves(id),
    montant         NUMERIC(10,3) NOT NULL CHECK (montant > 0),
    date_paiement   DATE NOT NULL DEFAULT CURRENT_DATE,
    mode            VARCHAR(20) NOT NULL CHECK (mode IN ('especes','virement','mobile')),
    remarque        VARCHAR(200),
    saisi_par       INT REFERENCES utilisateurs(id),
    annee_scolaire  VARCHAR(9) NOT NULL,
    supprime        BOOLEAN DEFAULT FALSE
);

-- Messagerie interne
CREATE TABLE messages (
    id                    SERIAL PRIMARY KEY,
    expediteur_id         INT NOT NULL REFERENCES utilisateurs(id),
    destinataire_id       INT NOT NULL REFERENCES utilisateurs(id),
    eleve_id              INT REFERENCES eleves(id),
    objet                 VARCHAR(150) NOT NULL,
    corps                 TEXT NOT NULL,
    lien                  VARCHAR(255),
    brouillon             BOOLEAN DEFAULT FALSE,
    lu                    BOOLEAN DEFAULT FALSE,
    masque_destinataire   BOOLEAN DEFAULT FALSE,
    envoye_le             TIMESTAMP DEFAULT NOW()
);
-- Annonces générales (immuables une fois publiées)
CREATE TABLE annonces (
    id          SERIAL PRIMARY KEY,
    auteur_id   INT NOT NULL REFERENCES utilisateurs(id),
    titre       VARCHAR(150) NOT NULL,
    contenu     TEXT NOT NULL,
    cible       VARCHAR(20) NOT NULL DEFAULT 'tous'
                CHECK (cible IN ('tous','parent','enseignant','eleve')),
    corrige_id  INT REFERENCES annonces(id),
    publie_le   TIMESTAMP DEFAULT NOW()
);