export function isMissingImportValue(value: unknown): boolean {
  return value === undefined || value === null ||
    (typeof value === "string" && value.trim() === "");
}

/** Accept only real calendar dates in the database's YYYY-MM-DD form. */
export function isStrictIsoDate(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day <= daysInMonth[month - 1];
}

export function resolveOptionalImportDate(
  value: unknown,
  fallback: string,
  field: string,
): string {
  if (isMissingImportValue(value)) return fallback;
  if (!isStrictIsoDate(value)) {
    throw new Error(`${field} must be a valid date in YYYY-MM-DD format`);
  }
  return (value as string).trim();
}
