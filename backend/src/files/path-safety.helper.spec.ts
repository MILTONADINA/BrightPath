import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveStoredObjectMeta } from './path-safety.helper';

/**
 * F0787 — "A storage-list outage is accepted as successful upload verification".
 *
 * resolveStoredObjectMeta is the ONLY thing that proves a presigned upload
 * actually landed, and the only place the REAL stored MIME/size is read. Every
 * "we could not check" branch must fail closed, and every failure must be
 * distinguishable: FILE_NOT_FOUND (404, you never uploaded it) vs a retryable
 * storage-verification error (500, try again).
 *
 * Fixtures are tagged so a value sourced from the wrong place cannot pass by
 * coincidence: the stored metadata says application/pdf/4242 while the client
 * claims image/gif/7.
 */
const CLIENT_MIME = 'image/gif';
const CLIENT_SIZE = 7;
const STORED_MIME = 'application/pdf';
const STORED_SIZE = 4242;
/** Storage eTag of the exact confirmed object (INV-STORAGE-004). */
const STORED_ETAG = '"0123abcd"';

const call = (list: unknown) =>
  resolveStoredObjectMeta(list as never, 'uuid.pdf', CLIENT_MIME, CLIENT_SIZE);

const captured = (list: unknown): DomainException => {
  try {
    call(list);
  } catch (e) {
    return e as DomainException;
  }
  throw new Error('expected resolveStoredObjectMeta to throw, it returned');
};

describe('resolveStoredObjectMeta (F0787 fail-closed verification)', () => {
  describe('regression — storage could not verify the object', () => {
    it('F0787-regression: rejects a null listing (supabase-js { data: null, error }) as retryable, not verified', () => {
      const err = captured(null);
      expect(err).toBeInstanceOf(DomainException);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.getStatus()).toBe(500);
      expect(err.details).toMatchObject({
        path: 'uuid.pdf',
        reason: 'storage-listing-unavailable',
        // The client's claims are recorded as DIAGNOSTICS only — proving they
        // were seen and deliberately NOT used as the resolved values.
        claimedMimeType: CLIENT_MIME,
        claimedSize: CLIENT_SIZE,
      });
    });

    it('F0787-regression: rejects an undefined listing the same way', () => {
      const err = captured(undefined);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.details).toMatchObject({
        reason: 'storage-listing-unavailable',
      });
    });

    it('F0787-regression: rejects an entry with no metadata rather than substituting the client MIME/size', () => {
      const err = captured([{ name: 'uuid.pdf' }]);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.details).toMatchObject({ reason: 'storage-metadata-missing' });
    });

    it('F0787-regression: rejects an entry whose metadata has a mimetype but no numeric size', () => {
      const err = captured([
        { name: 'uuid.pdf', metadata: { mimetype: STORED_MIME } },
      ]);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.details).toMatchObject({ reason: 'storage-metadata-missing' });
    });

    it('F0787-regression: rejects a non-finite metadata size', () => {
      const err = captured([
        {
          name: 'uuid.pdf',
          metadata: { mimetype: STORED_MIME, size: Number.NaN },
        },
      ]);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.details).toMatchObject({ reason: 'storage-metadata-missing' });
    });

    it('F0787-regression: rejects an empty-string mimetype', () => {
      const err = captured([
        { name: 'uuid.pdf', metadata: { mimetype: '', size: STORED_SIZE } },
      ]);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
    });

    it('F0787-regression: a substring-matched sibling object is NOT accepted as the confirmed key', () => {
      // `list()` is called with a `search` filter, which matches substrings, so
      // a non-empty listing does not mean the confirmed object exists.
      const err = captured([
        {
          name: 'not-the-uuid.pdf',
          metadata: {
            mimetype: STORED_MIME,
            size: STORED_SIZE,
            eTag: STORED_ETAG,
          },
        },
      ]);
      expect(err.code).toBe(ErrorCode.FILE_NOT_FOUND);
      expect(err.getStatus()).toBe(404);
    });
  });

  describe('INV-STORAGE-004 — object identity is fixed at confirmation', () => {
    it('refuses a listing whose entry carries no eTag (nothing to re-verify later)', () => {
      const err = captured([
        {
          name: 'uuid.pdf',
          metadata: { mimetype: STORED_MIME, size: STORED_SIZE },
        },
      ]);
      expect(err.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(err.details).toMatchObject({ reason: 'storage-etag-missing' });
    });
  });

  describe('preservation — the authorized happy path still works', () => {
    it('preserves the verified upload: returns the STORED metadata, never the client claims', () => {
      const resolved = call([
        {
          name: 'uuid.pdf',
          metadata: {
            mimetype: STORED_MIME,
            size: STORED_SIZE,
            eTag: STORED_ETAG,
          },
        },
      ]);
      expect(resolved).toEqual({
        resolvedMime: STORED_MIME,
        resolvedSize: STORED_SIZE,
        resolvedEtag: STORED_ETAG,
      });
      // Tagged fixtures: the client values must not appear anywhere.
      expect(resolved.resolvedMime).not.toBe(CLIENT_MIME);
      expect(resolved.resolvedSize).not.toBe(CLIENT_SIZE);
    });

    it('preserves a genuinely zero-byte stored object (0 is a real size, not "missing")', () => {
      expect(
        call([
          {
            name: 'uuid.pdf',
            metadata: { mimetype: STORED_MIME, size: 0, eTag: STORED_ETAG },
          },
        ]),
      ).toEqual({
        resolvedMime: STORED_MIME,
        resolvedSize: 0,
        resolvedEtag: STORED_ETAG,
      });
    });

    it('preserves an exact match found among several listed objects', () => {
      const list = [
        {
          name: 'other-uuid.pdf',
          metadata: { mimetype: 'text/html', size: 1, eTag: 'other' },
        },
        {
          name: 'uuid.pdf',
          metadata: {
            mimetype: STORED_MIME,
            size: STORED_SIZE,
            eTag: STORED_ETAG,
          },
        },
      ];
      expect(list.length).toBeGreaterThan(1);
      expect(call(list)).toEqual({
        resolvedMime: STORED_MIME,
        resolvedSize: STORED_SIZE,
        resolvedEtag: STORED_ETAG,
      });
    });

    it('preserves FILE_NOT_FOUND (404) for a genuinely empty listing — the upload never completed', () => {
      const err = captured([]);
      expect(err.code).toBe(ErrorCode.FILE_NOT_FOUND);
      expect(err.getStatus()).toBe(404);
      expect(err.message).toMatch(/not found in storage/i);
    });
  });
});
