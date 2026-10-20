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
  '_terms',
  '_',
  '__',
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
    expect(assertSafeIdentifier('x9_y', 'table')).toBe('x9_y');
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

  it.each(['user', 'select', 'ORDER', 'public.table', 'Group'])(
    'refuses the reserved word %p, which would parse as syntax',
    (name) => {
      expect(() =>
        assertSafeIdentifier(name, 'alias', {
          qualified: true,
          allowUppercase: true,
        }),
      ).toThrow(/unsafe alias identifier/);
    },
  );

  it('still admits a reserved word that is an exact member of a closed set', () => {
    expect(assertSafeIdentifier('user', 'alias', { allowed: ['user'] })).toBe(
      'user',
    );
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

  it('admits only the members of an allow-list, exactly', () => {
    const lockModes = ['UPDATE', 'SHARE'] as const;
    for (const mode of lockModes) {
      expect(
        assertSafeIdentifier(mode, 'row lock mode', { allowed: lockModes }),
      ).toBe(mode);
    }
    for (const bad of [
      'update',
      'Update',
      'NOWAIT',
      'UPDATE NOWAIT',
      'UPDATE;',
      'SHARE ',
      'KEY SHARE',
      '',
      'terms',
    ]) {
      expect(() =>
        assertSafeIdentifier(bad, 'row lock mode', { allowed: lockModes }),
      ).toThrow(/unsafe row lock mode identifier/);
    }
  });

  it.each([
    ['mixed-case', 'Terms'],
    ['quoted', '"terms"'],
    ['semicolon', 'terms; DROP TABLE x'],
    ['whitespace', 'two words'],
    ['upper-case SQL phrase', 'DROP TABLE'],
    ['upper-case statement keyword', 'SELECT'],
    ['empty', ''],
  ])(
    'refuses an allow-list holding a %s entry, even for a member',
    (_l, entry) => {
      expect(() =>
        assertSafeIdentifier(entry, 'table', { allowed: ['terms', entry] }),
      ).toThrow(/unsafe table allow-list entry/);
      expect(() =>
        assertSafeIdentifier('terms', 'table', { allowed: ['terms', entry] }),
      ).toThrow(/unsafe table allow-list entry/);
    },
  );

  it('admits the row lock mode phrases in an allow-list', () => {
    const modes = ['UPDATE', 'NO KEY UPDATE', 'SHARE', 'KEY SHARE'] as const;
    for (const mode of modes) {
      expect(assertSafeIdentifier(mode, 'lock', { allowed: modes })).toBe(mode);
    }
  });

  it('keeps an allow-list authoritative over the shape options', () => {
    expect(() =>
      assertSafeIdentifier('NOWAIT', 'row lock mode', {
        allowed: ['UPDATE'],
        allowUppercase: true,
        qualified: true,
      }),
    ).toThrow(/unsafe/);
  });

  it('prefixes the error with the calling guard when asked', () => {
    expect(() =>
      assertSafeIdentifier('x y', 'table', {
        errorPrefix: 'live cascade guard',
      }),
    ).toThrow(
      'live cascade guard: refusing to build SQL with an unsafe table identifier "x y"',
    );
  });

  it('refuses non-string input at runtime', () => {
    for (const value of [undefined, null, 7, {}, ['terms']]) {
      expect(() => assertSafeIdentifier(value, 'table')).toThrow(
        /unsafe table identifier/,
      );
    }
  });

  it('names what was refused and quotes the offending value safely', () => {
    expect(() => assertSafeIdentifier('x; y', 'column')).toThrow(
      'refusing to build SQL with an unsafe column identifier "x; y"',
    );
  });
});
