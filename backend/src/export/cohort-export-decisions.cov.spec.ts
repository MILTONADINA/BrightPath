import {
  officialDocumentStateFor,
  sealIssuedDocument,
  verifyIssuedDocument,
} from './cohort-export-issuance.helper';
import {
  decideRetrieval,
  RETRIEVAL_GRANT_TTL_SECONDS,
} from './cohort-export-retrieval.helper';

describe('officialDocumentStateFor', () => {
  it('maps the shared lifecycle onto the document stepper and hides unmapped states', () => {
    expect(officialDocumentStateFor('REQUESTED')).toBe('requested');
    expect(officialDocumentStateFor('VERIFIED')).toBe('verified');
    expect(officialDocumentStateFor('READY')).toBe('issued');
    expect(officialDocumentStateFor('FAILED')).toBeNull();
    expect(officialDocumentStateFor('PURGED')).toBeNull();
  });
});

describe('verifyIssuedDocument', () => {
  const issuedAt = new Date('2026-06-01T00:00:00Z');
  const seal = sealIssuedDocument('digest-1', 'k1', issuedAt);
  const key = (over: object = {}) => ({
    key_id: 'k1',
    valid_from: new Date('2026-01-01'),
    rotated_at: null,
    revoked_at: null,
    ...over,
  });

  it('reports each historical outcome truthfully', () => {
    expect(verifyIssuedDocument(seal, 'other', [key()], null)).toBe(
      'BYTES_MISMATCH',
    );
    expect(
      verifyIssuedDocument(
        { ...seal, seal_digest: 'tampered' },
        'digest-1',
        [key()],
        null,
      ),
    ).toBe('BYTES_MISMATCH');
    expect(
      verifyIssuedDocument(seal, 'digest-1', [key({ key_id: 'k2' })], null),
    ).toBe('UNKNOWN_KEY');
    expect(
      verifyIssuedDocument(
        seal,
        'digest-1',
        [key({ revoked_at: new Date('2026-05-01') })],
        null,
      ),
    ).toBe('KEY_REVOKED_BEFORE_ISSUE');
    expect(
      verifyIssuedDocument(
        seal,
        'digest-1',
        [key({ revoked_at: new Date('2026-07-01') })],
        null,
      ),
    ).toBe('KEY_REVOKED_AFTER_ISSUE');
    expect(verifyIssuedDocument(seal, 'digest-1', [key()], 'successor-1')).toBe(
      'SUPERSEDED',
    );
    expect(
      verifyIssuedDocument(
        seal,
        'digest-1',
        [key({ rotated_at: new Date('2026-08-01') })],
        null,
      ),
    ).toBe('VALID_KEY_SINCE_ROTATED');
    expect(
      verifyIssuedDocument(
        seal,
        'digest-1',
        [key({ rotated_at: new Date('2026-02-01') })],
        null,
      ),
    ).toBe('VALID');
  });
});

describe('decideRetrieval remaining denials', () => {
  const now = new Date('2026-11-18T10:00:00Z');
  const job = (over: object = {}) =>
    ({
      state: 'READY',
      purpose: 'p',
      organization_id: 'o1',
      artifact_digest: 'dg',
      expires_at: null,
      official_document: false,
      issuer_key_id: null,
      origin: 'GENERATED',
      ...over,
    }) as never;
  const recipients = [
    {
      recipient_id: 'u1',
      confirmed_at: new Date('2026-01-01'),
      revoked_at: null,
    },
  ];
  const req = (over: object = {}) =>
    ({
      caller_id: 'u1',
      purpose: 'p',
      caller_scope_covers_leaf: true,
      now,
      ...over,
    }) as never;
  const denial = (d: unknown) => (d as { denial?: string }).denial;

  it('denies a job whose artifact digest is missing or substituted', () => {
    expect(
      denial(
        decideRetrieval(job({ artifact_digest: null }), recipients, req()),
      ),
    ).toBe('ARTIFACT_MISMATCH');
    expect(
      denial(
        decideRetrieval(job(), recipients, req({ expected_digest: 'other' })),
      ),
    ).toBe('ARTIFACT_MISMATCH');
  });

  it('denies an official document without server issuer authority, even for uploads', () => {
    expect(
      denial(
        decideRetrieval(
          job({ official_document: true, issuer_key_id: null }),
          recipients,
          req(),
        ),
      ),
    ).toBe('ISSUER_AUTHORITY_MISSING');
    expect(
      denial(
        decideRetrieval(
          job({
            official_document: true,
            issuer_key_id: 'k',
            origin: 'UPLOAD',
          }),
          recipients,
          req(),
        ),
      ),
    ).toBe('ISSUER_AUTHORITY_MISSING');
  });

  it('caps the grant at the export expiry, else the bounded capability lifetime', () => {
    const soon = new Date(now.getTime() + 60_000);
    expect(
      decideRetrieval(job({ expires_at: soon }), recipients, req()),
    ).toMatchObject({ ok: true, grant_expires_at: soon });
    const result = decideRetrieval(
      job(),
      recipients,
      req({ expected_digest: 'dg' }),
    ) as { grant_expires_at: Date };
    expect(result.grant_expires_at.getTime()).toBe(
      now.getTime() + RETRIEVAL_GRANT_TTL_SECONDS * 1000,
    );
  });
});
