/** The server's rule (connector-text.helper.ts): one calendar date or one document number is no account number. */
const DATE =
  /(?<!\p{Nd}[\s./-]?)((?:19|20)[0-9]{2})-([0-9]{2})-([0-9]{2})(?![\s./-]?\p{Nd})/u;
const NUMBERED =
  /(?<![\p{L}\p{Nd}])(?<!\p{Nd}[\s./-])\p{L}{2,12}[-/](?:19|20)[0-9]{2}[-/][0-9]{1,6}(?![\s./-]?\p{Nd})/u;

function withoutReference(text: string): string {
  const date = DATE.exec(text);
  if (date) {
    const day = `${date[1]}-${date[2]}-${date[3]}`;
    const real = new Date(`${day}T00:00:00Z`);
    if (!Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === day) return text.replace(date[0], '');
  }
  return text.replace(NUMBERED, '');
}

export const holdsAccountNumber = (value: string): boolean =>
  (withoutReference(value.normalize('NFKC')).match(/\p{Nd}/gu)?.length ?? 0) >= 8;
