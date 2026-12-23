// Test-only world for the effective-mark reader tests: the real PrismaService
// against a real PostgreSQL (PGlite) holding the WHOLE migration chain, with
// one register whose stored marks differ from their effective marks.
import { resolve } from 'node:path';
import type { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';

const uuid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const W = {
  TENANT: uuid('1', 1),
  OTHER_TENANT: uuid('1', 2),
  SCHOOL: uuid('2', 1),
  SIBLING: uuid('2', 2),
  /** Principal and teacher rows in SCHOOL; class teacher of CLASS. */
  HEAD: uuid('3', 1),
  GRANTER: uuid('3', 2),
  STAFF: uuid('4', 1),
  CLASS: uuid('5', 1),
  SECTION: uuid('5', 2),
  GRADE: uuid('5', 3),
  YEAR: uuid('5', 4),
  TERM: uuid('5', 5),
  RECORD: uuid('6', 1),
  /** Learner n (1..4) and their profile and register entry. */
  student: (n: number) => uuid('7', n),
  profile: (n: number) => uuid('8', n),
  entry: (n: number) => uuid('9', n),
};

/**
 * Stored marks: 1 present, 2 absent, 3 absent, 4 present.
 * Effective:    1 late (v2 absent, v3 late), 2 present, 3 present, 4 present.
 * Learner 4 also has two rows no reader may apply: another tenant's and a
 * sibling school's.
 */
export const STORED = ['present', 'absent', 'absent', 'present'];
export const EFFECTIVE = ['late', 'present', 'present', 'present'];

export const today = new Date(`${new Date().toISOString().slice(0, 10)}Z`);

export async function startEffectiveMarkWorld(): Promise<ReleaseAuthorityDb> {
  const repo = resolve(__dirname, '../../..');
  process.env.MIGRATIONS_DIR = resolve(repo, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    repo,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  const db = await startReleaseAuthorityDb('boot-sign-in');
  try {
    await seed(db.prisma);
  } catch (error) {
    await db.stop();
    throw error;
  }
  return db;
}

async function person(
  prisma: PrismaService,
  id: string,
  name: string,
  organizationId: string,
) {
  const email = `${id}@example.test`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO auth.users (id, email) VALUES ('${id}', '${email}') ON CONFLICT (id) DO NOTHING`,
  );
  await prisma.public_users.upsert({
    where: { id },
    create: { id, email, first_name: name, last_name: 'Test' },
    update: {},
  });
  const profile = {
    tenant_id: W.TENANT,
    organization_id: organizationId,
    full_name: `${name} Test`,
  };
  await prisma.profiles.upsert({
    where: { id },
    create: { id, ...profile },
    update: profile,
  });
}

async function seed(prisma: PrismaService) {
  for (const [id, slug] of [
    [W.TENANT, 'effective-mark'],
    [W.OTHER_TENANT, 'effective-mark-other'],
  ]) {
    await prisma.tenants.create({
      data: { id, name: slug, slug, type: 'school', country_code: 'KE' },
    });
  }
  await prisma.tenants.update({
    where: { id: W.TENANT },
    data: { timezone: 'UTC' },
  });
  for (const [id, name] of [
    [W.SCHOOL, 'Main'],
    [W.SIBLING, 'Sibling'],
  ]) {
    await prisma.$transaction([
      prisma.organizations.create({
        data: { id, tenant_id: W.TENANT, name, type: 'school' },
      }),
      prisma.schools.create({
        data: { tenant_id: W.TENANT, organization_id: id, name },
      }),
    ]);
  }
  await person(prisma, W.HEAD, 'Head', W.SCHOOL);
  // A grant is never self-granted, so a second person grants it.
  await person(prisma, W.GRANTER, 'Granter', W.SCHOOL);
  await prisma.staff.create({
    data: {
      id: W.STAFF,
      tenant_id: W.TENANT,
      organization_id: W.SCHOOL,
      user_id: W.HEAD,
      staff_number: 'S-1',
      employee_type: 'permanent',
      designation: 'Head',
      gender: 'female',
      phone: '+254700000001',
      hire_date: today,
    },
  });
  for (const role of ['principal', 'teacher']) {
    await prisma.user_roles.create({
      data: {
        user_id: W.HEAD,
        tenant_id: W.TENANT,
        organization_id: W.SCHOOL,
        role,
      },
    });
  }
  await prisma.access_grants.create({
    data: {
      tenant_id: W.TENANT,
      organization_id: W.SCHOOL,
      principal_id: W.HEAD,
      role: 'teacher',
      scope_kind: 'SCHOOL',
      operations: ['attendance.register.mark.correct'],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 86_400_000),
      granted_by: W.GRANTER,
      intent_id: uuid('a', 1),
      request_digest: 'digest',
      grant_key: 'effective-mark-teacher',
    },
  });
  await seedClass(prisma);
  await seedRegister(prisma);
}

async function seedClass(prisma: PrismaService) {
  const year = {
    start_date: new Date(Date.UTC(today.getUTCFullYear(), 0, 1)),
    end_date: new Date(Date.UTC(today.getUTCFullYear(), 11, 31)),
  };
  await prisma.academic_years.create({
    data: {
      id: W.YEAR,
      tenant_id: W.TENANT,
      name: 'Year',
      status: 'active',
      ...year,
    },
  });
  await prisma.terms.create({
    data: {
      id: W.TERM,
      tenant_id: W.TENANT,
      academic_year_id: W.YEAR,
      name: 'Term',
      number: 1,
      ...year,
    },
  });
  await prisma.grade_levels.create({
    data: {
      id: W.GRADE,
      tenant_id: W.TENANT,
      organization_id: W.SCHOOL,
      name: 'Grade 1',
      code: 'G1',
      level: 1,
      education_level: 'primary',
    },
  });
  await prisma.classes.create({
    data: {
      id: W.CLASS,
      tenant_id: W.TENANT,
      organization_id: W.SCHOOL,
      academic_year_id: W.YEAR,
      grade_level_id: W.GRADE,
      class_teacher_id: W.STAFF,
      name: 'Class 1',
    },
  });
  await prisma.class_sections.create({
    data: {
      id: W.SECTION,
      tenant_id: W.TENANT,
      class_id: W.CLASS,
      name: 'A',
    },
  });
  for (let n = 1; n <= 4; n += 1) {
    await person(prisma, W.profile(n), `Learner${n}`, W.SCHOOL);
    await prisma.students.create({
      data: {
        id: W.student(n),
        tenant_id: W.TENANT,
        organization_id: W.SCHOOL,
        profile_id: W.profile(n),
        admission_number: `ADM-${n}`,
        first_name: `Learner${n}`,
        last_name: 'Test',
        current_status: 'active',
      },
    });
    await prisma.student_enrollments.create({
      data: {
        tenant_id: W.TENANT,
        student_id: W.student(n),
        academic_year_id: W.YEAR,
        grade_level_id: W.GRADE,
        class_section_id: W.SECTION,
        enrollment_date: new Date(Date.UTC(today.getUTCFullYear(), 0, 1)),
        status: 'active',
      },
    });
  }
}

async function seedRegister(prisma: PrismaService) {
  const stored = new Date(Date.now() - 3_600_000);
  await prisma.attendance_records.create({
    data: {
      id: W.RECORD,
      tenant_id: W.TENANT,
      organization_id: W.SCHOOL,
      class_id: W.CLASS,
      date: today,
      status: 'completed',
      marked_by: W.HEAD,
      marked_at: stored,
      updated_at: stored,
    },
  });
  for (let n = 1; n <= 4; n += 1) {
    await prisma.attendance_entries.create({
      data: {
        id: W.entry(n),
        tenant_id: W.TENANT,
        organization_id: W.SCHOOL,
        attendance_record_id: W.RECORD,
        student_id: W.student(n),
        status: STORED[n - 1],
        created_at: stored,
        updated_at: stored,
      },
    });
  }
  const versions: [number, number, string, string, string?, string?][] = [
    [1, 2, 'present', 'absent'],
    [1, 3, 'absent', 'late'],
    [2, 2, 'absent', 'present'],
    [3, 2, 'absent', 'present'],
    [4, 2, 'present', 'absent', W.OTHER_TENANT],
    [4, 3, 'present', 'absent', W.TENANT, W.SIBLING],
  ];
  for (const [index, version] of versions.entries()) {
    const [n, versionNo, previous, status, tenant, school] = version;
    await addCorrection(prisma, {
      id: uuid('b', index + 1),
      learner: n,
      versionNo,
      previous,
      status,
      tenantId: tenant,
      organizationId: school,
    });
  }
}

export async function addCorrection(
  prisma: PrismaService,
  version: {
    id: string;
    learner: number;
    versionNo: number;
    previous: string;
    status: string;
    tenantId?: string;
    organizationId?: string;
  },
) {
  await prisma.attendance_entry_corrections.create({
    data: {
      id: version.id,
      tenant_id: version.tenantId ?? W.TENANT,
      organization_id: version.organizationId ?? W.SCHOOL,
      attendance_record_id: W.RECORD,
      attendance_entry_id: W.entry(version.learner),
      student_id: W.student(version.learner),
      intent_id: version.id,
      version_no: version.versionNo,
      status: version.status,
      previous_status: version.previous,
      reason: 'marked in error',
      corrected_by: W.HEAD,
    },
  });
}
