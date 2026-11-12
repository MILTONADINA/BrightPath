import { REQUIRED_SERVER_SECRETS, SECRET_INVENTORY } from './secret-inventory';
import {
  inventoryEntryProblems,
  inventoryGaps,
  isPublicPrefixed,
} from './security-secret-hygiene.helper';

describe('secret inventory (feature 80)', () => {
  it('FR-008 every inventoried secret records purpose, environment, owner, consumers, rotation, revocation, break-glass and recovery', () => {
    for (const e of SECRET_INVENTORY) expect([e.name, inventoryEntryProblems(e)]).toEqual([e.name, []]);
  });

  it('FR-008 every required server secret is inventoried', () => {
    expect(inventoryGaps(REQUIRED_SERVER_SECRETS, SECRET_INVENTORY)).toEqual([]);
  });

  it('US-80.2 no inventoried secret carries a public build prefix and regenerable session keys have a rotation limit', () => {
    for (const e of SECRET_INVENTORY) {
      expect(isPublicPrefixed(e.name)).toBe(false);
      if (e.name === 'BFF_SESSION_KEYS') expect(e.rotation_limit_days).toBe(90);
    }
  });

  it('US-80.2 the inventory holds no secret values', () => {
    expect(JSON.stringify(SECRET_INVENTORY)).not.toMatch(/eyJ|sk_live|postgres(ql)?:\/\//);
  });
});
