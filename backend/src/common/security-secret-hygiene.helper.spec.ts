import {
  inventoryEntryProblems,
  inventoryGaps,
  looksSecret,
  publicPrefixViolations,
  redactSecrets,
  REDACTED,
  scanForCanaries,
  secretFingerprint,
  type SecretInventoryEntry,
} from './security-secret-hygiene.helper';

const entry = (
  over: Partial<SecretInventoryEntry> = {},
): SecretInventoryEntry => ({
  name: 'ENCRYPTION_KEY',
  purpose: 'Stored-field encryption root',
  environment: 'production',
  owner: 'Platform owner',
  consumers: ['backend'],
  store: 'VERCEL_ENV',
  custody_class: 'NON_REGENERABLE',
  rotation_procedure:
    'Versioned envelope backfill (no rotation until re-encryption exists)',
  revocation_procedure: 'Add version, backfill, retire',
  break_glass: 'Sealed offline copy',
  compromise_recovery: 'Rotate by overlap, re-encrypt, invalidate sessions',
  rotation_limit_days: null,
  ...over,
});

// Synthetic canaries assembled at runtime so no literal credential shape is committed.
const fakeStripe = ['sk', 'live', '1234567890abcd'].join('_');
const fakePassword = ['canary', 'pw', '0042'].join('-');
const fakeDsn = `${['postgresql', '//app'].join(':')}:${fakePassword}@db:5432/x`;

describe('secret hygiene (feature 80)', () => {
  it('FR-007 secret-shaped names under public build prefixes are violations; publishable keys are not', () => {
    expect(
      publicPrefixViolations([
        'VITE_STORAGE_ENCRYPTION_KEY',
        'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY',
        'VITE_SUPABASE_ANON_KEY',
        'VITE_API_BASE_URL',
        'ENCRYPTION_KEY',
      ]),
    ).toEqual([
      'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY',
      'VITE_STORAGE_ENCRYPTION_KEY',
    ]);
    expect(looksSecret('VITE_SENTRY_DSN')).toBe(false);
    expect(looksSecret('VITE_PRIVATE_THING')).toBe(true);
  });

  it('FR-010 canary scan finds raw, base64, hex and URL-encoded canaries and fails on empty populations', () => {
    const canary = 'canary+value/with=signs-01';
    for (const form of [
      canary,
      Buffer.from(canary).toString('base64').replace(/=+$/, ''),
      Buffer.from(canary).toString('hex'),
      encodeURIComponent(canary),
    ])
      expect(
        scanForCanaries([{ source: 'x', content: `..${form}..` }], [canary])
          .pass,
      ).toBe(false);
    expect(scanForCanaries([], [canary]).pass).toBe(false);
    expect(scanForCanaries([{ source: 'x', content: '' }], []).pass).toBe(
      false,
    );
  });

  it('FR-020 redaction removes configured secret values, their encodings and secret shapes', () => {
    const configured = 'configured-canary-root-value-0001';
    const text = [
      `raw=${configured}`,
      `b64=${Buffer.from(configured).toString('base64')}`,
      'auth=Bearer abc.def.ghi',
      `dsn=${fakeDsn}`,
      'ct=bp1.A256GCM.k1.QUJDRA',
      `stripe=${fakeStripe}`,
    ].join(' ');
    const out = redactSecrets(text, [configured]);
    expect(out).not.toContain(configured);
    expect(out).not.toContain(fakePassword);
    expect(out).not.toContain(fakeStripe);
    expect(out).not.toContain('QUJDRA');
    expect(out).toContain('//app:');
    expect(out).toContain(REDACTED);
  });

  it('FR-008 an inventory entry is complete only with every custody field and an approved store', () => {
    expect(inventoryEntryProblems(entry())).toEqual([]);
    expect(
      inventoryEntryProblems(entry({ owner: '', consumers: [], store: 'GIT' })),
    ).toEqual(['owner', 'consumers', 'store']);
    expect(inventoryEntryProblems(entry({ name: 'VITE_X_SECRET' }))).toContain(
      'public_prefix',
    );
    expect(
      inventoryGaps(['ENCRYPTION_KEY', 'EVENT_FEED_CURSOR_SECRET'], [entry()]),
    ).toEqual(['EVENT_FEED_CURSOR_SECRET']);
  });

  it('FR-008 fingerprints are 12-hex prefixes that never reveal the value', () => {
    const f = secretFingerprint('value');
    expect(f).toMatch(/^[0-9a-f]{12}$/);
    expect(f).not.toContain('value');
  });
});
