/**
 * Parse a single CSV line into fields, honoring RFC-4180 double-quoted fields
 * (which may contain commas) and `""`-escaped quotes.
 *
 * R48: replaces the naive `line.split(',')` used by the onboarding import
 * parsers, which corrupted any row with a comma inside a field — a quoted
 * guardian name ("Mensah, Ama") or medical note ("Asthma, peanut allergy")
 * split into extra tokens, shifting every later column by one (spurious
 * validation errors, or silently truncated/mis-filed data).
 */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'; // escaped quote
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}
