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
    '2026-12-31--4455',
    'release 2026-12-31 build 77',
    'INV-2026-000123, page 12',
    '2026-12-31\u2f0099',
    '2026-12-31\u319299',
    '2026-12-31\u216b99',
    '2026-12-31\u316499',
    '2026-12-31a9',
    '\u216b-2026-000123',
    '\u3164\u3164-2026-000123',
    '\uff12\uff10\uff12\uff16-12-31',
    '4111  2026-12-31',
    '4111_2026-12-31',
    '4111\u00a0\u20132026-12-31',
    'INV-2026-000123--4455',
    'INV-2026-000123 or 4455',
  ])('%s is refused when new and hidden when stored', (text) => {
    expect(() => requireConnectorText(['ok', text])).toThrow(
      'Use a reference without account numbers',
    );
    expect(shownConnectorText(['ok', text])).toEqual([
      'ok',
      PROTECTED_REFERENCE,
    ]);
  });

  it('refuses every grouping of an account number that looks like a date', () => {
    const between = [
      '',
      ' ',
      '  ',
      '-',
      '--',
      '_',
      '/',
      '. ',
      '\u2013',
      '\u3000',
      ' - ',
      'a',
      ' build ',
      '\u2f00',
      '\u216b',
      '\u3164',
      '\u200b',
      '\u0301',
    ];
    for (const digits of [
      '202612314455',
      '411120261231',
      '4420261231',
      '2026123199',
    ])
      for (const one of between)
        for (const two of between)
          for (let cut = 1; cut < digits.length - 1; cut++) {
            const grouped = digits
              .replace('20261231', '2026-12-31')
              .replace(/^(.{1,4})(?=2026-)/, `$1${one}`)
              .replace(/(?<=-12-31)(?=\d)/, two);
            const plain = `${digits.slice(0, cut)}${one}${digits.slice(cut, cut + 1)}${two}${digits.slice(cut + 1)}`;
            expect([grouped, holdsAccountNumber(grouped)]).toEqual([
              grouped,
              true,
            ]);
            expect([plain, holdsAccountNumber(plain)]).toEqual([plain, true]);
          }
  });

  it('leaves what is not text as it is', () => {
    expect(shownConnectorText(null)).toBeNull();
    expect(shownConnectorText(4111111111111111)).toBe(4111111111111111);
  });
});
