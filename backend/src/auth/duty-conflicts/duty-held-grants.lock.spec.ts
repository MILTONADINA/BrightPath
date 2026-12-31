import { readHeldGrants } from './duty-held-grants.helper';
import { injectedPrisma } from './injected-double.spec-helper';

/**
 * Feature 82 FR-019: two checks for one person never run at the same time. The
 * ids reach the check as the caller spelled them, and Postgres reads a uuid in
 * either letter case, so the lock must not depend on the spelling.
 */
const TENANT = 'abcdefab-0000-4000-8000-00000000000a';
const PERSON = 'fedcbafe-0000-4000-8000-00000000000b';

describe('feature 82 FR-019: one person has one duty lock', () => {
  it('takes the same lock for either letter case of the tenant and person ids', async () => {
    const keys: unknown[] = [];
    const client = await injectedPrisma({
      $executeRaw: (_sql: TemplateStringsArray, key: unknown) => {
        keys.push(key);
        return Promise.resolve(1);
      },
      access_grants: { findMany: () => Promise.resolve([]) },
      access_grant_revocations: { findMany: () => Promise.resolve([]) },
    });
    const read = (tenantId: string, principalId: string) =>
      readHeldGrants(client, {
        tenantId,
        principalId,
        organizationId: null,
        at: new Date(),
      });
    await read(TENANT, PERSON);
    await read(TENANT.toUpperCase(), PERSON.toUpperCase());
    const key = `access-duty:${TENANT}:${PERSON}`;
    expect(keys).toEqual([key, key]);
  });
});
