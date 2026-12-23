// INV-VERIFY-024-CLASS: Enumerates every slice source and migration file for a stored-row write.
/**
 * Feature 96 FR-016 (AC8): nothing stored is moved, rewritten or deleted. The
 * stored rows of both stores are compared around the reads and a withdrawal,
 * and a census covers every source file and migration of this slice.
 */
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRosterLearnerIds } from '../academic-publication/grade-target.helper';
import { AuditService } from '../audit/audit.service';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { listCurrentEnrolments } from './current-enrolments.helper';
import {
  publishLink,
  seedCohort,
  seedFeeVersion,
  seedLegacy,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const granted: string[] = [];
jest.mock('../auth/role-grants/school-capability-grants.helper', () => {
  const actual = jest.requireActual<object>(
    '../auth/role-grants/school-capability-grants.helper',
  );
  return {
    ...actual,
    schoolCapabilityGrants: jest.fn(async () =>
      granted.map((organizationId) => ({
        organizationId,
        capability: 'BP-PROGRESSION-WITHDRAW-001',
      })),
    ),
  };
});

const SRC = join(__dirname, '..');
const MIGRATIONS = join(__dirname, '../../../supabase/migrations');

/** The reader files this slice routes through the helper. */
const READERS = [
  'enrollments/enrolment-exit-scope.helper.ts',
  'enrollments/enrolment-exit-write.helper.ts',
  'enrollments/enrollment-status-guard.ts',
  'attendance/attendance-configured-session.helper.ts',
  'attendance/attendance-entries-enrollment.helper.ts',
  'academic-publication/grade-draft-cohort.helper.ts',
  'academic-publication/grade-target.helper.ts',
  'finance-collection/obligations/finance-obligation-issue.helper.ts',
  'finance-collection/obligations/finance-obligation-capture.helper.ts',
  'students/students-list-page.helper.ts',
  'enrollments/enrollment-write-scope.guard.ts',
  'common/student-taught-by-staff.helper.ts',
  'common/student-list-scope.helper.ts',
  'guardians/guardians-teacher-relationship.helper.ts',
];

const helpers = readdirSync(__dirname)
  .filter((name) => name.endsWith('.ts'))
  .filter((name) => !/(\.spec|\.spec-helper|\.test)\.ts$/.test(name))
  .map((name) => `enrolment-read/${name}`);

const WRITE =
  /\b(student_enrollments|enrolment_memberships)\s*\.\s*(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/g;

describe('FR-016 no stored enrolment row is moved or changed', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let userId = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    userId = await seedUser(prisma, tenant);
    granted.push(school.schoolId);
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const stored = async () => ({
    legacy: await prisma.student_enrollments.findMany({
      orderBy: { id: 'asc' },
    }),
    memberships: await prisma.enrolment_memberships.findMany({
      orderBy: { id: 'asc' },
    }),
  });

  it('AC8 the stored rows are unchanged by the reads and the fee run', async () => {
    const cohort = await seedCohort(prisma, school);
    await publishLink(prisma, school, cohort);
    const moved = await seedStudent(prisma, school);
    await seedLegacy(prisma, school, moved);
    await seedMembership(prisma, school, moved, cohort);
    await seedLegacy(prisma, school, await seedStudent(prisma, school));
    const before = await stored();

    const scope = {
      tenantId: school.tenantId,
      organizationId: school.schoolId,
    };
    await listCurrentEnrolments(prisma, { ...scope, learnerId: moved });
    await loadRosterLearnerIds(
      prisma,
      {
        ...scope,
        actorId: userId,
        roles: [],
        operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
      },
      {
        id: randomUUID(),
        classReferenceId: school.sectionId,
        subjectId: randomUUID(),
      },
    );
    const actor = {
      tenantId: school.tenantId,
      scope: { tenantWide: false, organizationIds: [school.schoolId] },
      actorId: userId,
    };
    const batch = await captureBatch(
      prisma,
      new FinanceObligationPayerSource(),
      actor,
      {
        fee_policy_version_id: await seedFeeVersion(prisma, school),
        intent_id: randomUUID(),
      },
    );
    await processPendingChunk(prisma, actor, batch);

    await expect(stored()).resolves.toEqual(before);
  });

  it('AC8 a withdrawal changes only the status of the legacy row', async () => {
    const cohort = await seedCohort(prisma, school);
    await publishLink(prisma, school, cohort);
    const learner = await seedStudent(prisma, school);
    const legacyId = await seedLegacy(prisma, school, learner);
    await seedMembership(prisma, school, learner, cohort);
    const before = await stored();

    await new EnrolmentExitService(prisma, new AuditService(prisma)).withdraw(
      {
        tenantId: school.tenantId,
        actorId: userId,
        scope: { tenantWide: false, organizationIds: [] },
      },
      legacyId,
      {
        effective_at: '2026-03-02T09:00:00.000Z',
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
      },
    );

    const after = await stored();
    expect(after.memberships).toEqual(before.memberships);
    expect(after.legacy).toEqual(
      before.legacy.map((row) =>
        row.id === legacyId
          ? { ...row, status: 'withdrawn', updated_at: expect.any(Date) }
          : row,
      ),
    );
  });

  it('AC8 the only write is the existing withdrawal status change', () => {
    expect(helpers.length).toBeGreaterThan(5);
    const writes = [...helpers, ...READERS].flatMap((file) =>
      [...readFileSync(join(SRC, file), 'utf8').matchAll(WRITE)].map(
        (match) => `${file} ${match[1]}.${match[2]}`,
      ),
    );
    expect(writes).toEqual([
      'enrollments/enrollment-status-guard.ts student_enrollments.updateMany',
    ]);
  });

  it('AC8 no migration of this slice writes or alters either store', () => {
    const files = readdirSync(MIGRATIONS).filter((name) =>
      name.startsWith('202612230150'),
    );
    expect(files).toHaveLength(2);
    for (const file of files) {
      const sql = readFileSync(join(MIGRATIONS, file), 'utf8').replace(
        /--.*$/gm,
        '',
      );
      expect(sql).not.toMatch(
        /\b(UPDATE|DELETE\s+FROM|INSERT\s+INTO|ALTER\s+TABLE|TRUNCATE(\s+TABLE)?)\s+(ONLY\s+)?(public\.)?(student_enrollments|enrolment_memberships)\b/i,
      );
    }
  });
});
