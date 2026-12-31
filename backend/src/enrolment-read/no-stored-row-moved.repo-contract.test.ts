/**
 * Feature 96 FR-016 (AC8): nothing stored is moved, rewritten or deleted. The
 * two enrolment stores are read back after this slice's migrations run again
 * over seeded rows and after every journey runs.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { AuditService } from '../audit/audit.service';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import { listStudentsPage } from '../students/students-list-page.helper';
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

const SLICE_MIGRATIONS = [
  '20261229215800_cohort_section_link_versions.sql',
  '20261229215900_enrolment_membership_ends.sql',
  '20261229220000_obligation_refusal_withdrawn_membership.sql',
];

describe('FR-016 no stored enrolment row is moved or changed', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let userId = '';
  let membershipId = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    school = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, school.tenantId);
    granted.push(school.schoolId);
    const linked = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    const [legacy, both, waiting, member] = await Promise.all(
      [1, 2, 3, 4].map(() => seedStudent(prisma, school)),
    );
    await seedLegacy(prisma, school, legacy);
    await seedLegacy(prisma, school, both);
    await seedMembership(prisma, school, both, linked);
    await seedLegacy(prisma, school, waiting);
    await seedMembership(prisma, school, waiting, unlinked);
    membershipId = await seedMembership(prisma, school, member, linked);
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

  it('AC8 the migrations of this slice leave both stores as they were', async () => {
    const before = await stored();
    expect(before.legacy).toHaveLength(3);
    expect(before.memberships).toHaveLength(3);
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    for (const name of SLICE_MIGRATIONS) {
      await client.query(
        readFileSync(
          join(__dirname, '../../../supabase/migrations', name),
          'utf8',
        ),
      );
    }
    await client.end();
    await expect(stored()).resolves.toEqual(before);
  });

  it('AC8 reads, a fee run and a membership withdrawal write no stored row', async () => {
    const before = await stored();
    const scope = {
      tenantId: school.tenantId,
      organizationId: school.schoolId,
    };
    await listCurrentEnrolments(prisma, scope);
    await loadConfiguredRoster(
      prisma,
      school.tenantId,
      school.schoolId,
      school.classId,
      new Date('2026-04-01T00:00:00Z'),
    );
    await listStudentsPage(
      prisma,
      school.tenantId,
      { classId: school.classId },
      { organization_id: school.schoolId },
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
    await new EnrolmentExitService(prisma, new AuditService(prisma)).withdraw(
      actor,
      membershipId,
      {
        effective_at: '2026-03-02T09:00:00.000Z',
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
      },
    );
    await expect(stored()).resolves.toEqual(before);
  });
});
