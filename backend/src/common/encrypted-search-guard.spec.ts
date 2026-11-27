import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  DATA_CLASS_ENCRYPTION_POLICIES,
  type DataClassEncryptionPolicy,
} from './data-class-encryption-policy';
import {
  assertEncryptedSearchAllowed,
  encryptedSearchIndex,
  searchPolicyOf,
} from './encrypted-search-guard';
import { FieldKeyring } from './field-envelope.helper';
import { EncryptionService } from './encryption.service';

const SECRET = 'b'.repeat(40);
const blindRing = () =>
  new FieldKeyring({
    purpose: 'BLIND_INDEX',
    versions: [{ key_id: 'bi1', state: 'ACTIVE', secret: SECRET }],
  });

/** Synthetic class with an explicit blind-index design (no real class has one). */
const searchable: DataClassEncryptionPolicy = {
  ...DATA_CLASS_ENCRYPTION_POLICIES[0],
  data_class: 'SYNTHETIC_INDEXED',
  searchable: {
    modes: ['EQUALITY', 'PREFIX'],
    leakage: 'equal inputs share an index',
  },
};
const resolveSynthetic = (c: string) =>
  c === searchable.data_class ? searchable : undefined;

function expectRefused(fn: () => unknown, secretTerm?: string) {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(DomainException);
  const err = caught as DomainException;
  expect(err.code).toBe(ErrorCode.SECURITY_ENCRYPTED_SEARCH_REFUSED);
  expect(err.getStatus()).toBe(422);
  const body = JSON.stringify(err.getResponse());
  expect(err.details).toBeUndefined();
  if (secretTerm) expect(body).not.toContain(secretTerm);
}

describe('encrypted-search guard (FR-006)', () => {
  const unsearchable = DATA_CLASS_ENCRYPTION_POLICIES.filter(
    (p) => p.searchable === null,
  );

  it('FR-006 every registered class currently has no blind-index design', () => {
    expect(unsearchable.length).toBe(DATA_CLASS_ENCRYPTION_POLICIES.length);
    expect(unsearchable.length).toBeGreaterThan(0);
  });

  it.each(unsearchable.map((p) => p.data_class))(
    'FR-006 refuses every mode over %s (searchable=null) without leaking the term',
    (dataClass) => {
      for (const mode of [
        'EQUALITY',
        'PREFIX',
        'SUBSTRING',
        'RANGE',
      ] as const) {
        expectRefused(
          () =>
            encryptedSearchIndex({
              dataClass,
              mode,
              normalised: 'penicillin-allergy',
              keyring: blindRing(),
            }),
          'penicillin-allergy',
        );
        expect(
          searchPolicyOf(
            DATA_CLASS_ENCRYPTION_POLICIES.find(
              (p) => p.data_class === dataClass,
            ),
          )?.blind_index,
        ).toBeNull();
      }
    },
  );

  it('FR-006 refuses an unknown data class', () => {
    expectRefused(() =>
      assertEncryptedSearchAllowed('NOT_A_CLASS', 'EQUALITY'),
    );
    expectRefused(() =>
      encryptedSearchIndex({
        dataClass: 'NOT_A_CLASS',
        mode: 'EQUALITY',
        normalised: 'x',
        keyring: blindRing(),
      }),
    );
  });

  it('FR-006 refuses a mode that is not in the class policy', () => {
    expectRefused(() =>
      assertEncryptedSearchAllowed(
        'SYNTHETIC_INDEXED',
        'SUBSTRING',
        resolveSynthetic,
      ),
    );
    expectRefused(() =>
      assertEncryptedSearchAllowed(
        'SYNTHETIC_INDEXED',
        'RANGE',
        resolveSynthetic,
      ),
    );
  });

  it('FR-006 refuses PREFIX even when listed, because no prefix index design exists', () => {
    expectRefused(() =>
      assertEncryptedSearchAllowed(
        'SYNTHETIC_INDEXED',
        'PREFIX',
        resolveSynthetic,
      ),
    );
  });

  it('FR-006 refuses a missing or wrong-purpose keyring with the same typed error', () => {
    const fieldRing = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'k1', state: 'ACTIVE', secret: SECRET }],
    });
    const base = {
      dataClass: 'SYNTHETIC_INDEXED',
      mode: 'EQUALITY' as const,
      normalised: 'v',
    };
    expectRefused(() =>
      encryptedSearchIndex({ ...base, keyring: null }, resolveSynthetic),
    );
    expectRefused(() =>
      encryptedSearchIndex({ ...base, keyring: fieldRing }, resolveSynthetic),
    );
  });

  it('FR-006 an allowed equality search compares blind indexes, never plaintext', () => {
    const ring = blindRing();
    const a = encryptedSearchIndex(
      {
        dataClass: 'SYNTHETIC_INDEXED',
        mode: 'EQUALITY',
        normalised: 'term',
        keyring: ring,
      },
      resolveSynthetic,
    );
    const b = encryptedSearchIndex(
      {
        dataClass: 'SYNTHETIC_INDEXED',
        mode: 'EQUALITY',
        normalised: 'term',
        keyring: ring,
      },
      resolveSynthetic,
    );
    expect(a).toBe(b);
    expect(a).not.toContain('term');
    expect(a.startsWith('bi1.')).toBe(true);
  });

  it('FR-006 EncryptionService.searchEncryptedField refuses every registered class', () => {
    const prior = process.env.ENCRYPTION_KEY;
    process.env.ENCRYPTION_KEY = 'e'.repeat(40);
    try {
      const svc = new EncryptionService();
      expect(Array.from(DATA_CLASS_ENCRYPTION_POLICIES).length).toBeGreaterThan(
        0,
      );
      for (const p of DATA_CLASS_ENCRYPTION_POLICIES)
        expectRefused(() =>
          svc.searchEncryptedField(p.data_class, 'EQUALITY', 'x', blindRing()),
        );
    } finally {
      if (prior === undefined) delete process.env.ENCRYPTION_KEY;
      else process.env.ENCRYPTION_KEY = prior;
    }
  });
});
