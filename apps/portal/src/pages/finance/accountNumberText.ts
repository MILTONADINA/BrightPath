/** The server's rule (connector-text.helper.ts): one date or one document number that stands alone is no account number. */
const DATE = /((?:19|20)[0-9]{2})-([0-9]{2})-([0-9]{2})/gu;
const NUMBERED = /\p{L}{2,12}[-/](?:19|20)[0-9]{2}[-/][0-9]{1,6}/gu;
/** Other digits that may stand beside the reference (a build, a page). */
const BESIDE = 3;

const digits = (text: string): number =>
  (text.match(/\p{Nd}/gu) ?? []).length;

function realDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

/** A reference stands alone when a letter separates it from every other digit. */
function standsAlone(before: string, after: string): boolean {
  return (
    !/\p{Nd}[^\p{L}]*$/u.test(before) &&
    !/^[^\p{L}]*\p{Nd}/u.test(after) &&
    digits(before + after) <= BESIDE
  );
}

function isReference(text: string): boolean {
  const dates = [...text.matchAll(DATE)].filter(([day]) => realDate(day));
  return [...dates, ...text.matchAll(NUMBERED)].some((found) =>
    standsAlone(
      text.slice(0, found.index),
      text.slice(found.index + found[0].length),
    ),
  );
}

export function holdsAccountNumber(value: string): boolean {
  const text = value.normalize('NFKC');
  return digits(text) >= 8 && !isReference(text);
}
