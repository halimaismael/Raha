// Les dates arrivent du backend en UTC (ISO 8601). On les affiche dans le
// fuseau du pays choisi (Country.timezone), pas dans celui du téléphone.

export function formatDate(
  value: string | Date,
  timezone: string,
  locale = 'fr',
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' },
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: timezone }).format(date);
  } catch {
    return date.toLocaleDateString(locale, options);
  }
}

export function formatTime(value: string | Date, timezone: string, locale = 'fr'): string {
  return formatDate(value, timezone, locale, { hour: '2-digit', minute: '2-digit' });
}
