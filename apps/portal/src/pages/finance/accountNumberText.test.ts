import { expect, it } from 'vitest';
import { holdsAccountNumber } from './accountNumberText';

it('J196: the form follows the server: dates and year numbers pass, account numbers do not', () => {
  for (const text of ['release-2026-12-31', 'INV-2026-000123', 'shortcode 600000']) expect(holdsAccountNumber(text)).toBe(false);
  for (const text of ['1234 5678 9012', '2026-1234 5678 9012', '20261231', '2026-1234', '2026-1234  2026-5678', 'INV-2026-000123 and INV-2026-000124', 'period 2026-02-30', '2026-12-31--4455', '2026-12-31\u2f0099', '\u216b-2026-000123', 'release 2026-12-31 build 77', '4111  2026-12-31', '4111_2026-12-31', 'INV-2026-000123 or 4455', '٠١٢٣٤٥٦٧٨٩']) expect(holdsAccountNumber(text)).toBe(true);
});
