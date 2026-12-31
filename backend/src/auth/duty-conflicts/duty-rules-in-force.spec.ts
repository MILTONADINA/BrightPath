import { Prisma } from '@prisma/client';
import { PendingMigrationException } from '../../common/pending-schema.helper';
import { issueRoleGrant } from '../role-grants/role-grant-issue.helper';
import {
  ADMIN,
  actor,
  grantStoreFake,
  NOW,
  SCHOOL_A,
  seedGrant,
  STAFF,
} from '../role-grants/role-grants.spec-helper';
import { readDutyRulesInForce } from './duty-rules-in-force.helper';
import { injectedPrisma } from './injected-double.spec-helper';

/**
 * Feature 82 FR-017: the published rules are an authority source of every grant
 * write. A source that cannot answer refuses; it never means "no rules".
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';

/** What Postgres answers through Prisma before the duty migration applies. */
const missingTable = () =>
  new Prisma.PrismaClientKnownRequestError(
    'relation "public.access_duty_platform_rule_publications" does not exist',
    { code: 'P2010', clientVersion: 'test', meta: { code: '42P01' } },
  );

describe('feature 82 FR-017: an unreadable rule source refuses', () => {
  it('answers the registered unavailable refusal before the duty migration', async () => {
    const client = await injectedPrisma({
      $queryRaw: () => Promise.reject(missingTable()),
    });
    const read = readDutyRulesInForce(client, TENANT, SCHOOL);
    await expect(read).rejects.toBeInstanceOf(PendingMigrationException);
    await expect(read).rejects.toMatchObject({
      status: 503,
      migration: '20261230012600_access_duty_rule_versions.sql',
    });
  });

  it('passes every other database fault through unchanged', async () => {
    const fault = new Error('pool down');
    const client = await injectedPrisma({
      $queryRaw: () => Promise.reject(fault),
    });
    await expect(readDutyRulesInForce(client, TENANT, SCHOOL)).rejects.toBe(
      fault,
    );
  });

  it('refuses over a source with no raw read, never answering no rules', async () => {
    const client = await injectedPrisma({});
    await expect(readDutyRulesInForce(client, TENANT, SCHOOL)).rejects.toThrow(
      TypeError,
    );
  });

  it('refuses a role grant before the duty migration, writing nothing', async () => {
    const db = grantStoreFake();
    seedGrant(db, {});
    db.$queryRaw.mockRejectedValue(missingTable());
    await expect(
      issueRoleGrant(
        await injectedPrisma(db),
        actor(ADMIN),
        {
          intent_id: '30000000-0000-4000-8000-000000000001',
          principal_id: STAFF,
          role: 'teacher',
          organization_id: SCHOOL_A,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PendingMigrationException);
    expect(db.access_grants.rows).toHaveLength(1);
    expect(db.access_grant_events.rows).toHaveLength(0);
  });
});
