/**
 * Feature 82 FR-017 on real persistence: with a rule table absent, the read of
 * the real PrismaService answers the registered refusal, not a bare error.
 */
import { randomUUID } from 'node:crypto';
import {
  reconnect,
  startCohortLifecycleDb,
} from '../../cohort-profiles/testing/cohort-lifecycle-db.spec-helper';
import { PendingMigrationException } from '../../common/pending-schema.helper';
import type { ReleaseAuthorityDb } from '../../release-authority/testing/release-authority-pglite.fixtures';
import { readDutyRulesInForce } from './duty-rules-in-force.helper';

describe('feature 82 FR-017 before the duty-rule migration', () => {
  let db: ReleaseAuthorityDb;
  beforeAll(async () => {
    db = await startCohortLifecycleDb();
  }, 240_000);
  afterAll(async () => {
    await db?.stop();
  });

  it('refuses with the pending-migration answer on the real error shape', async () => {
    const rename = (from: string, to: string) =>
      db.prisma.$executeRawUnsafe(`ALTER TABLE public.${from} RENAME TO ${to}`);
    await rename('access_duty_platform_rule_publications', 'duty_away');
    try {
      await expect(
        readDutyRulesInForce(db.prisma, randomUUID(), null),
      ).rejects.toBeInstanceOf(PendingMigrationException);
    } finally {
      // The test server drops its one connection after a raised statement.
      await reconnect(db);
      await rename('duty_away', 'access_duty_platform_rule_publications');
    }
    await expect(
      readDutyRulesInForce(db.prisma, randomUUID(), null),
    ).resolves.toEqual([]);
  });
});
