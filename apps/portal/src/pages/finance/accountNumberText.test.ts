import { expect, it } from 'vitest';
import { holdsAccountNumber } from './accountNumberText';

it('J196: the form follows the server: dates and year numbers pass, account numbers do not', () => {
  for (const text of ['release-2026-12-31', 'INV-2026-000123', 'shortcode 600000']) expect(holdsAccountNumber(text)).toBe(false);
  for (const text of ['1234 5678 9012', '2026-1234 5678 9012', '20261231', '٠١٢٣٤٥٦٧٨٩']) expect(holdsAccountNumber(text)).toBe(true);
});
