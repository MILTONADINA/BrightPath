import {
  WEBHOOK_SETTINGS_KEY,
  backfillRequestDigest,
  derivedBackfillIntentId,
  entryEvents,
  entryOrganizationId,
  entryUrl,
  isPlainObject,
  isUuid,
  plaintextSecretEntries,
  stripRelocatedSecrets,
  type StoredWebhookEntry,
} from './webhook-secret-relocation.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '99999999-9999-4999-8999-999999999999';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const URL_A = 'https://hooks.example.org/brightpath-a';
const PLAINTEXT = 'whsec-test-' + 'helper-plaintext';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('plaintextSecretEntries', () => {
  it('finds nothing in a value that is not an array', () => {
    expect(plaintextSecretEntries(null)).toEqual([]);
    expect(plaintextSecretEntries(undefined)).toEqual([]);
    expect(plaintextSecretEntries({ secret: PLAINTEXT })).toEqual([]);
  });

  it('reports only positions holding a plain object with a non-empty string secret', () => {
    const entries = [
      { secret: PLAINTEXT },
      { secret: '' },
      { secret: null },
      'raw-string',
      null,
      [PLAINTEXT],
      { secret: 'whsec-test-' + 'second' },
    ];

    expect(plaintextSecretEntries(entries)).toEqual([
      { index: 0, secret: PLAINTEXT },
      { index: 6, secret: 'whsec-test-' + 'second' },
    ]);
  });

  it('reports nothing for an empty array or an array without secrets', () => {
    expect(plaintextSecretEntries([])).toEqual([]);
    expect(plaintextSecretEntries([{ url: URL_A }])).toEqual([]);
  });
});

describe('stripRelocatedSecrets', () => {
  it('removes the secret only at handled positions and leaves every other entry untouched', () => {
    const handledEntry: StoredWebhookEntry = {
      url: URL_A,
      secret: PLAINTEXT,
      name: 'kept',
    };
    const untouched: StoredWebhookEntry = { secret: 'whsec-test-' + 'later' };
    const stored: unknown[] = [handledEntry, untouched, 'raw-string', null];

    const stripped = stripRelocatedSecrets(stored, new Set([0, 2, 3]));

    expect(stripped).toHaveLength(4);
    expect(stripped[0]).toEqual({ url: URL_A, name: 'kept' });
    // An unhandled position keeps its secret for a later, resolvable run.
    expect(stripped[1]).toBe(untouched);
    expect((stripped[1] as StoredWebhookEntry).secret).toBe(
      'whsec-test-' + 'later',
    );
    // A handled position that is not a plain object is returned as stored.
    expect(stripped[2]).toBe('raw-string');
    expect(stripped[3]).toBeNull();
    // The stored entry itself is copied, never mutated in place.
    expect(handledEntry.secret).toBe(PLAINTEXT);
  });

  it('returns the same entries, in order, when nothing was handled', () => {
    const stored: unknown[] = [{ secret: PLAINTEXT }, { url: URL_A }];
    expect(stripRelocatedSecrets(stored, new Set())).toEqual(stored);
  });
});

describe('entry field reading', () => {
  it('accepts a UUID organization id and rejects any other value', () => {
    expect(entryOrganizationId({ organization_id: ORG_A })).toBe(ORG_A);
    expect(entryOrganizationId({ organization_id: 'ORG-A' })).toBeNull();
    expect(entryOrganizationId({})).toBeNull();
  });

  it('rejects events that are not an array of non-empty strings', () => {
    expect(entryEvents({ events: 'attendance.marked' })).toBeNull();
    expect(entryEvents({})).toBeNull();
    expect(entryEvents({ events: [] })).toBeNull();
    expect(entryEvents({ events: ['attendance.marked', ''] })).toBeNull();
    expect(entryEvents({ events: ['attendance.marked', 7] })).toBeNull();
  });

  it('returns every named event', () => {
    expect(
      entryEvents({ events: ['attendance.marked', 'student.created'] }),
    ).toEqual(['attendance.marked', 'student.created']);
  });

  it('accepts only an https URL', () => {
    expect(entryUrl({ url: URL_A })).toBe(URL_A);
    expect(
      entryUrl({ url: 'http://hooks.example.org/brightpath-a' }),
    ).toBeNull();
    expect(entryUrl({ url: 42 })).toBeNull();
    expect(entryUrl({})).toBeNull();
  });

  it('classifies plain objects, UUIDs and the settings key', () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(isUuid(ORG_A)).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid(7)).toBe(false);
    expect(WEBHOOK_SETTINGS_KEY).toBe('webhooks');
  });
});

describe('backfill identity', () => {
  it('derives a stable UUIDv5-shaped intent id per tenant and URL', () => {
    const first = derivedBackfillIntentId(TENANT_A, URL_A);
    const again = derivedBackfillIntentId(TENANT_A, URL_A);
    const otherTenant = derivedBackfillIntentId(TENANT_B, URL_A);
    const otherUrl = derivedBackfillIntentId(
      TENANT_A,
      'https://hooks.example.org/brightpath-b',
    );

    expect(first).toBe(again);
    expect(first).toMatch(UUID_RE);
    expect(first[14]).toBe('5');
    expect(first).not.toBe(otherTenant);
    expect(first).not.toBe(otherUrl);
  });

  it('derives a 64-character request digest that changes with the events', () => {
    const digest = backfillRequestDigest(TENANT_A, URL_A, ['a.event']);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(backfillRequestDigest(TENANT_A, URL_A, ['a.event'])).toBe(digest);
    expect(backfillRequestDigest(TENANT_A, URL_A, ['other.event'])).not.toBe(
      digest,
    );
    expect(backfillRequestDigest(TENANT_B, URL_A, ['a.event'])).not.toBe(
      digest,
    );
  });
});
