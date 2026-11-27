import {
  ENCRYPTION_KEY_DERIVED_PURPOSES,
  NEVER_APPLICATION_KEY_ROOT,
  REQUIRED_SERVER_SECRETS,
  SECRET_INVENTORY,
} from './secret-inventory';
import { DIGEST_KEY_PURPOSES } from './purpose-keys.helper';
import {
  inventoryEntryProblems,
  inventoryGaps,
  isPublicPrefixed,
} from './security-secret-hygiene.helper';

describe('secret inventory (feature 80)', () => {
  it('FR-008 every inventoried secret records purpose, environment, owner, consumers, rotation, revocation, break-glass and recovery', () => {
    expect(Array.from(SECRET_INVENTORY).length).toBeGreaterThan(0);
    for (const e of SECRET_INVENTORY)
      expect([e.name, inventoryEntryProblems(e)]).toEqual([e.name, []]);
  });

  it('FR-008 every required server secret is inventoried', () => {
    expect(inventoryGaps(REQUIRED_SERVER_SECRETS, SECRET_INVENTORY)).toEqual(
      [],
    );
  });

  it('US-80.2 no inventoried secret carries a public build prefix and regenerable session keys have a rotation limit', () => {
    expect(Array.from(SECRET_INVENTORY).length).toBeGreaterThan(0);
    for (const e of SECRET_INVENTORY) {
      expect(isPublicPrefixed(e.name)).toBe(false);
      if (e.name === 'BFF_SESSION_KEYS') expect(e.rotation_limit_days).toBe(90);
    }
  });

  it('US-80.2 the inventory holds no secret values', () => {
    expect(JSON.stringify(SECRET_INVENTORY)).not.toMatch(
      /eyJ|sk_live|postgres(ql)?:\/\//,
    );
  });

  it('FR-005 no inventory entry describes one key serving two purposes or a provider JWT key root', () => {
    for (const e of SECRET_INVENTORY) {
      expect([
        e.name,
        /keyed digests|to be split per purpose|fallback until/i.test(e.purpose),
      ]).toEqual([e.name, false]);
    }
    const jwt = SECRET_INVENTORY.find((e) => e.name === 'SUPABASE_JWT_SECRET');
    expect(jwt?.purpose).toMatch(
      /never an application encryption or signing key root/,
    );
    expect(NEVER_APPLICATION_KEY_ROOT).toEqual(['SUPABASE_JWT_SECRET']);
    const cursor = SECRET_INVENTORY.find(
      (e) => e.name === 'EVENT_FEED_CURSOR_SECRET',
    );
    expect(cursor?.purpose).toMatch(/no fallback to provider JWT material/);
    expect(REQUIRED_SERVER_SECRETS).toContain('EVENT_FEED_CURSOR_SECRET');
  });

  it('FR-005 every digest purpose is listed as its own HKDF-derived purpose of ENCRYPTION_KEY', () => {
    for (const purpose of DIGEST_KEY_PURPOSES)
      expect(ENCRYPTION_KEY_DERIVED_PURPOSES).toContain(purpose);
    expect(new Set(ENCRYPTION_KEY_DERIVED_PURPOSES).size).toBe(
      ENCRYPTION_KEY_DERIVED_PURPOSES.length,
    );
  });
});
