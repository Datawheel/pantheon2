export function formatEditionDate(key, locale, month = "long") {
  return new Intl.DateTimeFormat(locale, {month, year: "numeric", timeZone: "UTC"}).format(
    new Date(`${key}-01T00:00:00Z`),
  );
}
