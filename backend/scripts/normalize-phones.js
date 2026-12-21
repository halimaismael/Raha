// Normalise au format international E.164 les numéros de téléphone saisis
// avant le passage au multi-pays (ex : "+269 321 23 45" -> "+2693212345").
//
//   node scripts/normalize-phones.js            -> simulation (n'écrit rien)
//   node scripts/normalize-phones.js --apply    -> applique les changements
//
// Chaque numéro est interprété dans le pays du compte (Comores pour tous
// les comptes existants). Un numéro invalide, ou dont la forme normalisée
// est déjà utilisée par un autre compte, est signalé et laissé tel quel.
// La connexion fonctionne de toute façon avec les deux formes (voir
// utils/phone.js), ce script sert à remettre la base au propre.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { normalizePhone } = require('../src/utils/phone');

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');

async function normalizeTable(label, delegate, countryOf) {
  const rows = await delegate.findMany({ select: { id: true, phone: true, ...(countryOf ? {} : { countryId: true }) } });
  const taken = new Set(rows.map((r) => r.phone));
  let changed = 0;
  for (const row of rows) {
    const countryId = countryOf ? await countryOf(row) : row.countryId;
    const normalized = normalizePhone(row.phone, countryId);
    if (!normalized) { console.warn(`⚠️  ${label} ${row.id} : numéro invalide "${row.phone}"`); continue; }
    if (normalized === row.phone) continue;
    if (taken.has(normalized)) { console.warn(`⚠️  ${label} ${row.id} : ${normalized} déjà utilisé, ignoré`); continue; }
    console.log(`${label} ${row.id} : "${row.phone}" -> ${normalized}`);
    if (APPLY) await delegate.update({ where: { id: row.id }, data: { phone: normalized } });
    taken.add(normalized);
    changed += 1;
  }
  console.log(`${label} : ${changed} numéro(s) ${APPLY ? 'normalisé(s)' : 'à normaliser'}.`);
}

async function main() {
  await normalizeTable('Usager', prisma.user);
  await normalizeTable('Chauffeur indépendant', prisma.independentDriver);
  await normalizeTable('Chauffeur d\'agence', prisma.driver, async (row) => {
    const d = await prisma.driver.findUnique({ where: { id: row.id }, include: { agency: { select: { countryId: true } } } });
    return d.agency.countryId;
  });
  if (!APPLY) console.log('\nSimulation uniquement. Relancez avec --apply pour écrire en base.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
