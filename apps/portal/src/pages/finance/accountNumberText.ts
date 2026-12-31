/** The server's rule (connector-text.helper.ts): a date or a year with a running number is no account number. */
const DATED =
  /(?<!\p{Nd}[\s./-]?)(?:19|20)\p{Nd}{2}(?:-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\p{Nd}|3[01])|[-/]\p{Nd}{1,6})(?![\s./-]?\p{Nd})/gu;

export const holdsAccountNumber = (value: string): boolean =>
  (value.normalize('NFKC').replace(DATED, '').match(/\p{Nd}/gu)?.length ?? 0) >= 8;
