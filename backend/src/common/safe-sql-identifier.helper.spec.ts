import { assertSafeIdentifier } from './safe-sql-identifier.helper';

const REFUSED_BY_EVERY_MODE = [
  'terms; DROP TABLE grades; --',
  "terms' OR '1'='1",
  'terms" --',
  '"terms"',
  "'terms'",
  'terms;',
  'terms grades',
  ' terms',
  'terms ',
  'terms\n',
  'terms\tgrades',
  'terms/**/',
  'terms--',
  'terms)',
  'ter-ms',
  '1_terms',
  'public.terms.extra',
  '.terms',
  'public.',
  '..',
  '',
  ' ',
  'a'.repeat(64),
  'public.' + 'a'.repeat(64),
  'tërms',
];

describe('assertSafeIdentifier', () => {
  it('returns a plain lower-snake identifier unchanged', () => {
    expect(assertSafeIdentifier('terms', 'table')).toBe('terms');
    expect(assertSafeIdentifier('_x9_y', 'table')).toBe('_x9_y');
    expect(assertSafeIdentifier('a'.repeat(63), 'table')).toBe('a'.repeat(63));
  });

  it.each(REFUSED_BY_EVERY_MODE)('refuses %p in every mode', (name) => {
    for (const options of [
      {},
      { qualified: true },
      { allowUppercase: true },
      { qualified: true, allowUppercase: true },
    ]) {
      expect(() => assertSafeIdentifier(name, 'table', options)).toThrow(
        /refusing to build SQL with an unsafe table identifier/,
      );
    }
  });

  it('refuses upper-case and schema qualification by default', () => {
    expect(() => assertSafeIdentifier('Terms', 'table')).toThrow(/unsafe/);
    expect(() => assertSafeIdentifier('public.terms', 'table')).toThrow(
      /unsafe/,
    );
  });

  it('accepts one optional qualifier only when qualified is set', () => {
    expect(assertSafeIdentifier('terms', 'table', { qualified: true })).toBe(
      'terms',
    );
    expect(
      assertSafeIdentifier('public.terms', 'table', { qualified: true }),
    ).toBe('public.terms');
    expect(() =>
      assertSafeIdentifier('Public.terms', 'table', { qualified: true }),
    ).toThrow(/unsafe/);
  });

  it('accepts upper-case only when allowUppercase is set', () => {
    expect(
      assertSafeIdentifier('UPDATE', 'lock', { allowUppercase: true }),
    ).toBe('UPDATE');
    expect(
      assertSafeIdentifier('Si.Col', 'column', {
        allowUppercase: true,
        qualified: true,
      }),
    ).toBe('Si.Col');
    expect(() =>
      assertSafeIdentifier('Si.Col', 'column', { allowUppercase: true }),
    ).toThrow(/unsafe/);
  });

  it('refuses non-string input at runtime', () => {
    for (const value of [undefined, null, 7, {}, ['terms']]) {
      expect(() =>
        assertSafeIdentifier(value as unknown as string, 'table'),
      ).toThrow(/unsafe table identifier/);
    }
  });

  it('names what was refused and quotes the offending value safely', () => {
    expect(() => assertSafeIdentifier('x; y', 'column')).toThrow(
      'refusing to build SQL with an unsafe column identifier "x; y"',
    );
  });
});
