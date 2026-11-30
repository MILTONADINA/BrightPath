import {
  decodeListCursorId,
  decodeListCursorSequence,
  encodeListCursor,
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_PATTERN,
  LIST_CURSOR_SEQUENCE_DTO_PATTERN,
  type ListCursorBinding,
} from './bound-list-cursor.helper';
import { ErrorCode } from './errors/error-codes';
import { canonicalDigest, canonicalJson } from './page-consistency.helper';
import {
  PURPOSE_KEY_INFO,
  purposeDigest,
  resetPurposeKeysForTest,
} from './purpose-keys.helper';

/**
 * PREFLIGHT G4.2 (API_DESIGN_SPEC §1, API-PAGE-AC-001): the one bound list
 * cursor. Every binding field is load-bearing: changing any one of them
 * refuses the cursor with PAGE.CURSOR.INVALID.
 */

const ROOT = 'bound-list-cursor-spec-root-0123456789abcdef';
const ID = '00000000-0000-4000-8000-000000000002';

const idBinding = (
  over: Partial<ListCursorBinding> = {},
): ListCursorBinding & { keyKind: 'id' } => ({
  endpoint: 'GET /finance/fee-items',
  filter: { status: 'published', organization_id: undefined },
  tenantId: 't1',
  schoolIds: ['s1', 's2'],
  ...over,
  keyKind: 'id',
});
const seqBinding = (
  over: Partial<ListCursorBinding> = {},
): ListCursorBinding & { keyKind: 'sequence' } => ({
  endpoint: 'GET /finance/obligation-batches/:id/items',
  filter: { batch_id: 'b1' },
  tenantId: 't1',
  schoolIds: ['s1'],
  ...over,
  keyKind: 'sequence',
});

const codeOf = (fn: () => unknown): unknown => {
  try {
    fn();
    return 'NO_ERROR';
  } catch (e) {
    return (e as { code?: unknown }).code;
  }
};
const INVALID = ErrorCode.PAGE_CURSOR_INVALID;

describe('G4.2 bound list cursor (API_DESIGN_SPEC §1, API-PAGE-AC-001)', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = ROOT;
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  it('uses its own HKDF purpose label under ENCRYPTION_KEY (no new secret)', () => {
    expect(PURPOSE_KEY_INFO.LIST_CURSOR).toBe(
      'brightpath/digest/LIST_CURSOR/v1',
    );
  });

  it('round-trips an id and a sequence, and a missing cursor is a first page', () => {
    const c = encodeListCursor(ID, idBinding());
    expect(c).toMatch(LIST_CURSOR_PATTERN);
    expect(c).not.toContain(ID);
    expect(c.length).toBeLessThanOrEqual(LIST_CURSOR_MAX_LENGTH);
    expect(decodeListCursorId(c, idBinding())).toBe(ID);
    const s = encodeListCursor(7, seqBinding());
    expect(decodeListCursorSequence(s, seqBinding())).toBe(7);
    expect(decodeListCursorId(undefined, idBinding())).toBeUndefined();
    expect(decodeListCursorId('', idBinding())).toBeUndefined();
  });

  it('school order and undefined filter fields do not change the binding', () => {
    const c = encodeListCursor(ID, idBinding());
    expect(
      decodeListCursorId(
        c,
        idBinding({ schoolIds: ['s2', 's1'], filter: { status: 'published' } }),
      ),
    ).toBe(ID);
  });

  it('refuses a cursor under another endpoint, filter, tenant, school set or tenant-wide partition', () => {
    const c = encodeListCursor(ID, idBinding());
    expect(codeOf(() => decodeListCursorId(c, idBinding()))).toBe('NO_ERROR');
    for (const over of [
      { endpoint: 'GET /finance/reversals' },
      { filter: { status: 'draft' } },
      { filter: {} },
      { tenantId: 't2' },
      { schoolIds: ['s1'] },
      { schoolIds: ['s1', 's2', 's3'] },
      { schoolIds: null },
    ] as Partial<ListCursorBinding>[])
      expect(codeOf(() => decodeListCursorId(c, idBinding(over)))).toBe(
        INVALID,
      );
  });

  it('refuses an id cursor on a sequence list (key kind is bound)', () => {
    const c = encodeListCursor(ID, idBinding());
    expect(
      codeOf(() =>
        decodeListCursorSequence(c, {
          ...seqBinding(),
          endpoint: 'GET /finance/fee-items',
          filter: { status: 'published' },
          schoolIds: ['s1', 's2'],
        }),
      ),
    ).toBe(INVALID);
  });

  it('refuses a cursor minted under a different server key', () => {
    const c = encodeListCursor(ID, idBinding());
    process.env.ENCRYPTION_KEY = `${ROOT}-rotated`;
    resetPurposeKeysForTest();
    expect(codeOf(() => decodeListCursorId(c, idBinding()))).toBe(INVALID);
  });

  it('refuses legacy bare keys, unknown versions, oversize, non-string and malformed encodings', () => {
    const c = encodeListCursor(ID, idBinding());
    const [, payload, tag] = c.split('.');
    expect(codeOf(() => decodeListCursorId(ID, idBinding()))).toBe(INVALID);
    expect(codeOf(() => decodeListCursorSequence('7', seqBinding()))).toBe(
      INVALID,
    );
    for (const bad of [
      `c2.${payload}.${tag}`,
      `c1.${payload}`,
      `c1.${payload}.${tag}.x`,
      `c1.${'A'.repeat(200)}.${tag}`,
      'x'.repeat(LIST_CURSOR_MAX_LENGTH + 1),
      { k: ID } as never,
    ])
      expect(codeOf(() => decodeListCursorId(bad, idBinding()))).toBe(INVALID);
  });

  it('refuses a correctly MAC-tagged payload that is not JSON or carries a wrong-kind key', () => {
    const sign = (payload: string, b: ListCursorBinding) =>
      `c1.${payload}.${purposeDigest(
        'LIST_CURSOR',
        [
          'c1',
          b.endpoint,
          b.keyKind,
          canonicalDigest(b.filter),
          b.tenantId,
          canonicalJson(b.schoolIds === null ? null : [...b.schoolIds].sort()),
          payload,
        ],
        'base64url',
      )}`;
    const b64 = (s: string) => Buffer.from(s).toString('base64url');
    // Control: the test signer reproduces the helper exactly.
    expect(
      decodeListCursorId(
        sign(b64(JSON.stringify({ k: ID })), idBinding()),
        idBinding(),
      ),
    ).toBe(ID);
    for (const payload of [
      b64('not json'),
      b64('null'),
      b64(JSON.stringify({ k: 5 })),
      b64(JSON.stringify({ k: '' })),
      b64(JSON.stringify({ k: 'x'.repeat(65) })),
    ])
      expect(
        codeOf(() =>
          decodeListCursorId(sign(payload, idBinding()), idBinding()),
        ),
      ).toBe(INVALID);
    for (const k of ['7', -1, 1.5, 2147483648])
      expect(
        codeOf(() =>
          decodeListCursorSequence(
            sign(b64(JSON.stringify({ k })), seqBinding()),
            seqBinding(),
          ),
        ),
      ).toBe(INVALID);
  });

  it('never mints a cursor for a key of the wrong kind', () => {
    expect(codeOf(() => encodeListCursor(7, idBinding()))).toBe(INVALID);
    expect(codeOf(() => encodeListCursor(ID, seqBinding()))).toBe(INVALID);
    expect(codeOf(() => encodeListCursor(-1, seqBinding()))).toBe(INVALID);
  });

  it('a refusal echoes neither the key nor the binding', () => {
    let message = '';
    try {
      decodeListCursorId(
        encodeListCursor(ID, idBinding()),
        idBinding({ tenantId: 't2' }),
      );
    } catch (e) {
      message = JSON.stringify((e as { getResponse(): unknown }).getResponse());
    }
    expect(message).toContain(INVALID);
    expect(message).not.toMatch(/t1|t2|s1|fee-items|0000/);
  });

  it('DTO shapes admit the opaque form and the legacy bare key only', () => {
    const c = encodeListCursor(ID, idBinding());
    expect(LIST_CURSOR_ID_DTO_PATTERN.test(c)).toBe(true);
    expect(LIST_CURSOR_ID_DTO_PATTERN.test(ID)).toBe(true);
    expect(LIST_CURSOR_ID_DTO_PATTERN.test('not-a-cursor')).toBe(false);
    expect(LIST_CURSOR_SEQUENCE_DTO_PATTERN.test(c)).toBe(true);
    expect(LIST_CURSOR_SEQUENCE_DTO_PATTERN.test('7')).toBe(true);
    expect(LIST_CURSOR_SEQUENCE_DTO_PATTERN.test('07')).toBe(false);
    expect(LIST_CURSOR_SEQUENCE_DTO_PATTERN.test('2147483648')).toBe(false);
  });
});
