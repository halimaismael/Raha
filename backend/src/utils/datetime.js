// Dates : stockées en UTC (Prisma / PostgreSQL), affichées dans le fuseau du pays.

function formatDateTime(date, { timezone = 'UTC', locale = 'fr', dateStyle = 'long', timeStyle = 'short' } = {}) {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle, timeStyle, timeZone: timezone }).format(new Date(date));
  } catch {
    return new Date(date).toISOString();
  }
}

function formatDate(date, { timezone = 'UTC', locale = 'fr' } = {}) {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: timezone }).format(new Date(date));
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

// Décalage (ms) entre l'heure locale d'un fuseau et l'UTC à un instant donné.
function timezoneOffsetMs(timezone, at) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+v.year, +v.month - 1, +v.day, +v.hour, +v.minute, +v.second);
  return asUtc - at.getTime();
}

// Bornes UTC [début, fin] d'une journée "YYYY-MM-DD" vue dans le fuseau du pays.
// Ex : le 10 août aux Comores (UTC+3) = du 9 août 21:00 UTC au 10 août 20:59:59 UTC.
function dayBoundsInTimezone(day, timezone = 'UTC') {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day));
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const utcMidnight = new Date(Date.UTC(y, m - 1, d));
  const offset = timezoneOffsetMs(timezone, utcMidnight);
  const start = new Date(utcMidnight.getTime() - offset);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
  return { start, end };
}

module.exports = { formatDateTime, formatDate, dayBoundsInTimezone, timezoneOffsetMs };
