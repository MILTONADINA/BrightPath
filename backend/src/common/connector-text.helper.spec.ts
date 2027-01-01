import {
  holdsAccountNumber,
  PROTECTED_REFERENCE,
  requireConnectorText,
  shownConnectorText,
} from './connector-text.helper';

/** Feature 75 (J196, J197, J201): account numbers are refused in new text and hidden in stored text. */
describe('connector text', () => {
  it.each([
    'release-2026-12-31',
    'INV-2026-000123',
    'contract 2026/17',
    'v12.4 build 77',
    'shortcode 600000',
  ])('%s is an ordinary reference', (text) => {
    expect(holdsAccountNumber(text)).toBe(false);
    expect(() => requireConnectorText(text)).not.toThrow();
    expect(shownConnectorText(text)).toBe(text);
  });

  it.each([
    '123456789012',
    '1234 5678 9012',
    '12-34-56-78',
    '2026-1234 5678 9012',
    '2026-12-31-4455',
    '4111 2026-12-31',
    '20261231',
    '٠١٢٣٤٥٦٧٨٩',
    'INV-2026-000123 acct 12345678',
    '2026-1234',
    '2026/12345',
    '2026-1234  2026-5678',
    'INV-2026-000123 and INV-2026-000124',
    '2026-12-31 to 2027-01-31',
    'period 2026-02-30',
    '4111-2026-123456',
  ])('%s is refused when new and hidden when stored', (text) => {
    expect(() => requireConnectorText(['ok', text])).toThrow(
      'Use a reference without account numbers',
    );
    expect(shownConnectorText(['ok', text])).toEqual([
      'ok',
      PROTECTED_REFERENCE,
    ]);
  });

  it('leaves what is not text as it is', () => {
    expect(shownConnectorText(null)).toBeNull();
    expect(shownConnectorText(4111111111111111)).toBe(4111111111111111);
  });
});
