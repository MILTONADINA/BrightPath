import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from './bound-list-cursor.helper';
import { canonicalDigest, canonicalJson } from './page-consistency.helper';
import { purposeDigest, resetPurposeKeysForTest } from './purpose-keys.helper';
import { ErrorCode } from './errors/error-codes';

// API_DESIGN_SPEC §1: authenticated cursors still reject unknown fields and
// impossible tuples. Exercise the existing decoder, not a second implementation.
const binding: ListCursorBinding & { keyKind: 'id' } = {
  endpoint: 'GET /finance/fee-items',
  keyKind: 'id',
  filter: {},
  tenantId: 'tenant-a',
  schoolIds: ['school-a'],
};
const key = '00000000-0000-4000-8000-000000000001';

function signedPayload(value: unknown): string {
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
  const tag = purposeDigest(
    'LIST_CURSOR',
    [
      'c1',
      binding.endpoint,
      binding.keyKind,
      canonicalDigest(binding.filter),
      binding.tenantId,
      canonicalJson(binding.schoolIds),
      payload,
    ],
    'base64url',
  );
  return `c1.${payload}.${tag}`;
}

const savedRoot = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'g42-payload-test-root-0123456789abcdef';
  resetPurposeKeysForTest();
});
afterAll(() => {
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
  resetPurposeKeysForTest();
});

describe('G4.2 cursor payload semantics (API-PAGE-AC-001)', () => {
  it('continues to round-trip the one supported key field', () => {
    expect(decodeListCursorId(encodeListCursor(key, binding), binding)).toBe(
      key,
    );
    expect(decodeListCursorId(signedPayload({ k: key }), binding)).toBe(key);
  });

  it.each([
    { k: key, direction: 'backward' },
    { k: key, snapshot: 'foreign-snapshot' },
    { k: key, version: 2 },
    { k: key, tenantId: 'tenant-b' },
  ])('refuses authenticated unknown payload fields: %j', (payload) => {
    expect(() => decodeListCursorId(signedPayload(payload), binding)).toThrow(
      expect.objectContaining({ code: ErrorCode.PAGE_CURSOR_INVALID }),
    );
  });

  it.each([null, [], [key], { k: null }, { k: 1 }, { k: '' }])(
    'refuses authenticated non-object or impossible key payloads: %j',
    (payload) => {
      expect(() => decodeListCursorId(signedPayload(payload), binding)).toThrow(
        expect.objectContaining({ code: ErrorCode.PAGE_CURSOR_INVALID }),
      );
    },
  );
});
