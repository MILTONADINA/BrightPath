/**
 * feature-62 SR-004 and SR-005 school boundary on the migrated database: the
 * whole committed migration chain in PGlite and the real Prisma client.
 */
import { schoolBoundaryScenarios } from './school-boundary.scenario.spec-helper';
import { startSchoolRecordDb } from './school-record-pglite.spec-helper';
import { seedWorld } from './school-record-world.spec-helper';

jest.setTimeout(240_000);

describe('feature-62 school boundary of governed school records (migrated database)', () => {
  let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;

  beforeAll(async () => {
    db = await startSchoolRecordDb();
    await db.prisma.$executeRawUnsafe(
      "SET session_replication_role = 'replica'",
    );
    await seedWorld(db.prisma);
    await db.prisma.$executeRawUnsafe(
      "SET session_replication_role = 'origin'",
    );
  });
  afterAll(() => db?.stop());

  schoolBoundaryScenarios(() => db.prisma);
});
