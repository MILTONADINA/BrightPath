import {
  admitVariantForInstitution,
  caseMayComplete,
  checkDistinctActors,
  checkSingleDomain,
  checkSupersede,
  itemNeedsExecution,
  logicalRequestDigest,
  normaliseLabel,
  normaliseSubjectCode,
  parseEffectiveDate,
  validateLevels,
  versionInForce,
  type SchemaVariant,
} from './graph-locale-policy-policy-helper';

const refusal = (v: { ok: boolean } & Record<string, unknown>) =>
  v.ok ? null : v.refusal;

describe('normaliseLabel / normaliseSubjectCode', () => {
  it('collapses whitespace, case and unicode composition', () => {
    expect(normaliseLabel('  Maths \t  PAPER  ')).toBe('maths paper');
    expect(normaliseLabel('é')).toBe(normaliseLabel('é'));
  });
  it('accepts non-Latin and punctuated codes and returns the normalised form', () => {
    expect(normaliseSubjectCode(' Hisabati-1 ')).toEqual({
      ok: true,
      value: 'hisabati-1',
    });
    expect(normaliseSubjectCode('مات')).toMatchObject({ ok: true });
  });
  it.each(['', '   ', '-start', '.x', 'a'.repeat(51), 'a<b>', 'a\nb'])(
    'refuses %j',
    (raw) => {
      expect(refusal(normaliseSubjectCode(raw))).toBe('CODE_INVALID');
    },
  );
  it('accepts the 50-character boundary', () => {
    expect(normaliseSubjectCode('a'.repeat(50)).ok).toBe(true);
  });
});

describe('admitVariantForInstitution', () => {
  const variant = (o: Partial<SchemaVariant> = {}): SchemaVariant => ({
    id: 'v1',
    kind: 'curriculum',
    institution_types: ['SECONDARY'],
    admitted_by_decision: 'DEC-1',
    status: 'admitted',
    ...o,
  });
  it('admits an admitted variant listing the institution type', () => {
    expect(admitVariantForInstitution(variant(), 'SECONDARY')).toMatchObject({
      ok: true,
    });
  });
  it.each([
    ['missing', null],
    ['unavailable', variant({ status: 'unavailable' })],
    ['no decision', variant({ admitted_by_decision: null })],
    ['empty decision', variant({ admitted_by_decision: '' })],
  ])('refuses a %s variant as unavailable (never a default)', (_n, v) => {
    expect(refusal(admitVariantForInstitution(v, 'SECONDARY'))).toBe(
      'VARIANT_UNAVAILABLE',
    );
  });
  it('refuses another institution type', () => {
    expect(refusal(admitVariantForInstitution(variant(), 'TVET'))).toBe(
      'INSTITUTION_TYPE_MISMATCH',
    );
  });
});

describe('validateLevels', () => {
  it('refuses an empty structure', () => {
    expect(refusal(validateLevels([]))).toBe('LEVELS_EMPTY');
  });
  it('refuses duplicate codes after normalisation and duplicate ordinals', () => {
    expect(
      refusal(
        validateLevels([
          { code: 'G1', name: 'a', ordinal: 1 },
          { code: ' g1 ', name: 'b', ordinal: 2 },
        ]),
      ),
    ).toBe('LEVEL_CODE_DUPLICATE');
    expect(
      refusal(
        validateLevels([
          { code: 'G1', name: 'a', ordinal: 1 },
          { code: 'G2', name: 'b', ordinal: 1 },
        ]),
      ),
    ).toBe('LEVEL_ORDINAL_DUPLICATE');
  });
  it('returns levels with trimmed NFC codes and keeps other fields', () => {
    const v = validateLevels([{ code: ' G1 ', name: 'Grade 1', ordinal: 1 }]);
    expect(v).toEqual({
      ok: true,
      value: [{ code: 'G1', name: 'Grade 1', ordinal: 1 }],
    });
  });
});

describe('parseEffectiveDate', () => {
  it('accepts a real calendar date, including a leap day', () => {
    expect(parseEffectiveDate('2028-02-29')).toEqual({
      ok: true,
      value: '2028-02-29',
    });
  });
  it.each([
    '2026-13-01',
    '2026-02-30',
    '2027-02-29',
    '26-01-01',
    '2026-1-1',
    '',
    '2026-01-01T00:00',
  ])('refuses %j', (v) => {
    expect(refusal(parseEffectiveDate(v))).toBe('EFFECTIVE_DATE_INVALID');
  });
});

describe('checkSupersede', () => {
  const current = {
    id: 'c',
    version_no: 3,
    status: 'current',
    effective_from: '2026-01-01',
  };
  it('is a compare-and-set that bumps the version', () => {
    expect(checkSupersede(current, 3, '2026-02-01')).toEqual({
      ok: true,
      value: { nextVersionNo: 4 },
    });
  });
  it('refuses a non-current version, a stale base and a non-later date', () => {
    expect(
      refusal(
        checkSupersede({ ...current, status: 'superseded' }, 3, '2026-02-01'),
      ),
    ).toBe('VERSION_NOT_CURRENT');
    expect(refusal(checkSupersede(current, 2, '2026-02-01'))).toBe(
      'STALE_BASE_VERSION',
    );
    expect(refusal(checkSupersede(current, 3, '2026-01-01'))).toBe(
      'EFFECTIVE_DATE_NOT_AFTER_CURRENT',
    );
    expect(refusal(checkSupersede(current, 3, '2025-12-31'))).toBe(
      'EFFECTIVE_DATE_NOT_AFTER_CURRENT',
    );
  });
});

describe('versionInForce', () => {
  const vs = [
    { effective_from: '2026-03-01', n: 'b' },
    { effective_from: '2026-01-01', n: 'a' },
    { effective_from: '2026-06-01', n: 'c' },
  ];
  it('picks the latest effective_from on or before the date, regardless of order', () => {
    expect(versionInForce(vs, '2026-03-01')?.n).toBe('b');
    expect(versionInForce(vs, '2026-05-31')?.n).toBe('b');
    expect(versionInForce(vs, '2030-01-01')?.n).toBe('c');
  });
  it('is null before the first version or with no versions', () => {
    expect(versionInForce(vs, '2025-12-31')).toBeNull();
    expect(versionInForce([], '2026-01-01')).toBeNull();
  });
});

describe('erasure', () => {
  it('an empty inventory never completes', () => {
    expect(caseMayComplete([])).toBe(false);
  });
  it('completes only when every item is terminal and exceptions cite a ground', () => {
    expect(
      caseMayComplete([
        { state: 'completed', exception_ground: null },
        { state: 'lawfully_excepted', exception_ground: 'legal hold' },
      ]),
    ).toBe(true);
    expect(
      caseMayComplete([{ state: 'lawfully_excepted', exception_ground: null }]),
    ).toBe(false);
    expect(
      caseMayComplete([
        { state: 'lawfully_excepted', exception_ground: '   ' },
      ]),
    ).toBe(false);
    expect(
      caseMayComplete([{ state: 'pending', exception_ground: null }]),
    ).toBe(false);
    expect(caseMayComplete([{ state: 'failed', exception_ground: null }])).toBe(
      false,
    );
  });
  it('retries only pending or failed items', () => {
    expect(itemNeedsExecution('pending')).toBe(true);
    expect(itemNeedsExecution('failed')).toBe(true);
    expect(itemNeedsExecution('completed')).toBe(false);
    expect(itemNeedsExecution('lawfully_excepted')).toBe(false);
  });
  it('requires distinct approver and executor', () => {
    expect(refusal(checkDistinctActors('u1', 'u1'))).toBe('ERASURE_SAME_ACTOR');
    expect(checkDistinctActors('u1', 'u2')).toEqual({ ok: true, value: true });
  });
});

describe('logicalRequestDigest', () => {
  const base = {
    tenantId: 't',
    organizationId: 's',
    rightKind: 'erasure',
    subjectIdentifier: 'Amina B',
  };
  it('is stable across subject case and whitespace', () => {
    expect(logicalRequestDigest(base)).toBe(
      logicalRequestDigest({ ...base, subjectIdentifier: '  amina   b ' }),
    );
    expect(logicalRequestDigest(base)).toMatch(/^[0-9a-f]{64}$/);
  });
  it('differs by tenant, school and right kind', () => {
    const d = logicalRequestDigest(base);
    expect(logicalRequestDigest({ ...base, tenantId: 't2' })).not.toBe(d);
    expect(logicalRequestDigest({ ...base, organizationId: 's2' })).not.toBe(d);
    expect(logicalRequestDigest({ ...base, rightKind: 'access' })).not.toBe(d);
  });
  it('cannot be forged by shifting fields across the boundary', () => {
    expect(
      logicalRequestDigest({ ...base, tenantId: 'ts', organizationId: '' }),
    ).not.toBe(
      logicalRequestDigest({ ...base, tenantId: 't', organizationId: 's' }),
    );
  });
});

describe('checkSingleDomain', () => {
  it('accepts exactly one known domain, even repeated', () => {
    expect(checkSingleDomain(['health'])).toEqual({
      ok: true,
      value: 'health',
    });
    expect(checkSingleDomain(['health', 'health'])).toEqual({
      ok: true,
      value: 'health',
    });
  });
  it('refuses none, several, and unknown domains', () => {
    expect(refusal(checkSingleDomain([]))).toBe('SAFEGUARDING_CROSS_DOMAIN');
    expect(refusal(checkSingleDomain(['health', 'conduct']))).toBe(
      'SAFEGUARDING_CROSS_DOMAIN',
    );
    expect(refusal(checkSingleDomain(['astrology']))).toBe(
      'SAFEGUARDING_CROSS_DOMAIN',
    );
  });
});
