const jwt = require('jsonwebtoken');

// Vérifie que l'utilisateur est connecté (token valide)
function verifierToken(req, res, next) {
  const entete = req.headers.authorization;   // "Bearer eyJhbGci..."

  if (!entete) {
    return res.status(401).json({ message: 'Vous devez être connecté' });
  }

  const token = entete.split(' ')[1];          // on garde seulement le token

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();                                     // tout est bon : on passe à la route
  } catch (err) {
    return res.status(401).json({ message: 'Session expirée, reconnectez-vous' });
  }
}

// Vérifie le rôle (RBAC) : exemple autoriser('admin', 'comptable')
function autoriser(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    next();
  };
}

module.exports = { verifierToken, autoriser };