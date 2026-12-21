const { verifyToken } = require('../utils/jwt');
const countryService = require('../services/country.service');

// Met un pays "en contexte" sur chaque requête : req.country (configuration
// complète) et req.countryId. Ordre de priorité :
//   1. en-tête X-Country (envoyé par l'app mobile / les plateformes web)
//      ou paramètre ?country=XX
//   2. pays rattaché au compte (countryId du jeton JWT)
//   3. Comores ("KM") par défaut — les anciennes versions de l'app, qui
//      n'envoient aucun pays, continuent donc de fonctionner à l'identique.
//
// Les créations rattachées à un professionnel (véhicule, trajet...) ne se
// fient PAS à ce contexte mais au pays du professionnel en base, pour qu'un
// en-tête modifié ne permette pas de publier dans un autre pays.
function tokenCountry(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    return verifyToken(header.split(' ')[1]).countryId || null;
  } catch {
    return null;
  }
}

function countryContext() {
  return async (req, res, next) => {
    try {
      const requested = req.headers['x-country'] || req.query.country;
      let country = null;
      if (requested) {
        country = await countryService.getCountry(requested);
        if (!country) return res.status(400).json({ message: `Pays inconnu : ${requested}` });
      }
      if (!country) country = await countryService.getCountry(tokenCountry(req));
      if (!country) country = await countryService.getDefaultCountry();
      req.country = country;
      req.countryId = country ? country.id : countryService.DEFAULT_COUNTRY_ID;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { countryContext };
