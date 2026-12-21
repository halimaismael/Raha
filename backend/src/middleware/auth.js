const { verifyToken } = require('../utils/jwt');

// Vérifie qu'un token valide est présent. Attache req.auth = { id, role, agencyId?, countryId?, scope? }
function requireAuth(allowedRoles = []) {
  return (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ message: "Authentification requise" });
    }
    const token = header.split(' ')[1];
    try {
      const decoded = verifyToken(token);
      if (allowedRoles.length && !allowedRoles.includes(decoded.role)) {
        return res.status(403).json({ message: "Accès refusé pour ce rôle" });
      }
      req.auth = decoded;
      next();
    } catch (err) {
      return res.status(401).json({ message: "Token invalide ou expiré" });
    }
  };
}

// ---- Super-admins : global ou par pays ----
// Un jeton super-admin sans "scope" (émis avant le multi-pays) est global.
function isGlobalAdmin(auth) {
  return auth?.role === 'SUPER_ADMIN' && auth.scope !== 'COUNTRY';
}

// Réservé au super-admin global (gestion des pays, des admins pays...).
function requireGlobalAdmin() {
  return (req, res, next) => {
    if (!isGlobalAdmin(req.auth)) {
      return res.status(403).json({ message: "Action réservée au super-admin global" });
    }
    next();
  };
}

// Pays auquel limiter les données d'un écran super-admin :
//  - admin pays : toujours SON pays (impossible d'en sortir) ;
//  - admin global : le pays demandé (?country=XX), sinon tous (null).
function adminCountryFilter(req) {
  if (req.auth?.role !== 'SUPER_ADMIN') return null;
  if (!isGlobalAdmin(req.auth)) return req.auth.countryId || '__none__';
  const requested = req.query.country || req.headers['x-admin-country'];
  return requested ? String(requested).toUpperCase() : null;
}

// Un admin pays ne peut agir que sur une ressource de son pays.
function canAdminCountry(auth, countryId) {
  return isGlobalAdmin(auth) || (auth?.role === 'SUPER_ADMIN' && auth.countryId === countryId);
}

module.exports = { requireAuth, requireGlobalAdmin, isGlobalAdmin, adminCountryFilter, canAdminCountry };
