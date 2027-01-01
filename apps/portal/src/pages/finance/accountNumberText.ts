/** The server's rule (connector-text.helper.ts): all digits belong to one date or one document number. */
const DATE = /((?:19|20)[0-9]{2})-([0-9]{2})-([0-9]{2})/u;
const NUMBERED =
  /(?:(?!\p{Default_Ignorable_Code_Point})\p{L}){2,12}[-/](?:19|20)[0-9]{2}[-/][0-9]{1,6}/u;

const digits = (text: string): number =>
  (text.normalize('NFKC').match(/\p{Nd}/gu) ?? []).length;

function realDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

/** Read as typed, never normalized: no symbol can become a letter or a digit. */
function isReference(text: string): boolean {
  const date = DATE.exec(text)?.[0];
  const found = date && realDate(date) ? date : NUMBERED.exec(text)?.[0];
  return found !== undefined && digits(text) === digits(found);
}

export function holdsAccountNumber(value: string): boolean {
  return digits(value) >= 8 && !isReference(value);
}
