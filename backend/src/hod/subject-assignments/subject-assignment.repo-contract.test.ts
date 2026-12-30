/**
 * feature-62 SR-AC2..SR-AC4 on the migrated database: the whole committed
 * migration chain in PGlite, the real Prisma client and the real service.
 */
import { startSchoolRecordDb } from '../../departments/school-records/school-record-pglite.spec-helper';
import { seedWorld } from '../../departments/school-records/school-record-world.spec-helper';
import { subjectAssignmentScenarios } from './subject-assignment.scenario.spec-helper';

jest.setTimeout(240_000);

describe('feature-62 governed staff subject assignment (migrated database)', () => {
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

  subjectAssignmentScenarios(() => db.prisma);
});
