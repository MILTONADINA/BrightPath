import { formatPayrollMoney } from '../payrollMoney';

/** Rows sorted by currency; a malformed cell becomes null (rendered suppressed). */
export function aggregateRows(totals: Record<string, string>): Array<{ currency: string; amount: string | null }> {
  return Object.keys(totals)
    .sort((a, b) => a.localeCompare(b))
    .map((currency) => {
      const shown = formatPayrollMoney(totals[currency], currency);
      return { currency, amount: shown.valid ? totals[currency] : null };
    });
}
