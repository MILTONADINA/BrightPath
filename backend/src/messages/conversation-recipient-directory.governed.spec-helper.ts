/**
 * TEST support for the message readers on the migrated database: one class per
 * way a subject assignment can be held, each with one learner and one guardian,
 * so a reader that admits or drops one way is visible by its guardian.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import {
  W,
  seedWorld,
  uuid,
} from '../departments/school-records/school-record-world.spec-helper';

export interface TeachingCase {
  teacher: string;
  staffId: string;
  classId: string;
  guardian: string;
}

/** Fixed order: the number gives every case its own ids. */
const CASES = [
  'governed',
  'legacy',
  'ended',
  'notYetInForce',
  'draft',
  'otherSchoolRecord',
  'otherTenantRecord',
] as const;
export type CaseName = (typeof CASES)[number];

const PAST = new Date('2026-01-05T00:00:00.000Z');
const FUTURE = new Date('2126-01-05T00:00:00.000Z');

const at = (index: number) => ({
  teacher: uuid(1000 + index),
  staffId: uuid(1100 + index),
  classId: uuid(1200 + index),
  section: uuid(1300 + index),
  student: uuid(1400 + index),
  guardian: uuid(1500 + index),
  guardianRow: uuid(1600 + index),
});

export const HOD_USER = uuid(1700);

export const cases: Record<CaseName, TeachingCase> = {
  governed: at(0),
  legacy: at(1),
  ended: at(2),
  notYetInForce: at(3),
  draft: at(4),
  otherSchoolRecord: at(5),
  otherTenantRecord: at(6),
};

async function seedPerson(
  prisma: PrismaService,
  id: string,
  name: string,
  role: string,
  school: string | null,
) {
  await prisma.public_users.create({
    data: {
      id,
      email: `${id}@example.test`,
      first_name: name,
      last_name: 'Synthetic',
    },
  });
  await prisma.profiles.create({
    data: { id, tenant_id: W.tenant, full_name: `${name} Synthetic` },
  });
  await prisma.user_roles.create({
    data: {
      user_id: id,
      tenant_id: W.tenant,
      organization_id: school,
      role,
    },
  });
}

/** A class of school A with one enrolled learner and that learner's guardian. */
async function seedClass(prisma: PrismaService, name: string, index: number) {
  const ids = at(index);
  await prisma.classes.create({
    data: {
      id: ids.classId,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      academic_year_id: W.year,
      grade_level_id: uuid(72),
      name,
    },
  });
  await prisma.class_sections.create({
    data: {
      id: ids.section,
      tenant_id: W.tenant,
      class_id: ids.classId,
      name,
    },
  });
  await prisma.students.create({
    data: {
      id: ids.student,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      admission_number: `case-${index}`,
      first_name: name,
      last_name: 'Learner',
    },
  });
  await prisma.student_enrollments.create({
    data: {
      tenant_id: W.tenant,
      student_id: ids.student,
      academic_year_id: W.year,
      grade_level_id: uuid(72),
      class_section_id: ids.section,
      status: 'enrolled',
      enrollment_date: new Date('2026-01-05'),
    },
  });
  await seedPerson(
    prisma,
    ids.guardian,
    `Guardian-${name}`,
    'parent',
    W.schoolA,
  );
  await prisma.guardians.create({
    data: {
      id: ids.guardianRow,
      tenant_id: W.tenant,
      user_id: ids.guardian,
      first_name: `Guardian-${name}`,
      last_name: 'Synthetic',
      phone_primary: '0',
    },
  });
  await prisma.student_guardians.create({
    data: {
      tenant_id: W.tenant,
      student_id: ids.student,
      guardian_id: ids.guardianRow,
      relationship: 'guardian',
    },
  });
}

/** One version of a governed subject assignment, published unless `draft`. */
async function seedVersion(
  prisma: PrismaService,
  name: CaseName,
  options: {
    versionNo?: number;
    ends?: boolean;
    effectiveFrom?: Date;
    publish?: boolean;
    tenantId?: string;
    schoolId?: string;
  } = {},
) {
  const { teacher, staffId, classId } = cases[name];
  const tenantId = options.tenantId ?? W.tenant;
  const schoolId = options.schoolId ?? W.schoolA;
  const version = await prisma.school_record_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: schoolId,
      family: 'staff_subject_assignment',
      record_key: `${staffId}:${W.subject}:${classId}:${W.year}`,
      version_no: options.versionNo ?? 1,
      staff_id: staffId,
      subject_id: W.subject,
      class_id: classId,
      academic_year_id: W.year,
      subject_user_id: teacher,
      ends: options.ends ?? false,
      effective_from: options.effectiveFrom ?? PAST,
      reason: 'synthetic',
      drafted_by: W.drafterUser,
      intent_id: randomUUID(),
      intent_digest: 'synthetic',
    },
  });
  if (options.publish === false) return;
  await prisma.school_record_publications.create({
    data: {
      version_id: version.id,
      tenant_id: tenantId,
      organization_id: schoolId,
      published_by: W.approverUser,
      intent_id: version.id,
    },
  });
}

export async function seedMessageReaders(prisma: PrismaService) {
  await prisma.$executeRawUnsafe("SET session_replication_role = 'replica'");
  await seedWorld(prisma);
  await seedPerson(prisma, HOD_USER, 'Head', 'hod', W.schoolA);
  await prisma.hod_assignments.create({
    data: {
      tenant_id: W.tenant,
      department_id: W.deptA,
      user_id: HOD_USER,
      start_date: new Date('2025-01-01'),
    },
  });
  for (const [index, name] of CASES.entries()) {
    const ids = at(index);
    const elsewhere = name === 'otherSchoolRecord';
    await seedClass(prisma, name, index);
    // The other school's teacher holds a tenant-wide role, so only the
    // school predicate of the governed record can keep them out.
    await seedPerson(
      prisma,
      ids.teacher,
      `Teacher-${name}`,
      'teacher',
      elsewhere ? null : W.schoolA,
    );
    await prisma.staff.create({
      data: {
        id: ids.staffId,
        tenant_id: W.tenant,
        organization_id: elsewhere ? W.schoolB : W.schoolA,
        user_id: ids.teacher,
        staff_number: `case-${index}`,
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'unspecified',
        phone: '0',
        hire_date: new Date('2025-01-01'),
      },
    });
  }
  await prisma.$executeRawUnsafe("SET session_replication_role = 'origin'");

  await prisma.staff_subject_assignments.create({
    data: {
      tenant_id: W.tenant,
      staff_id: cases.legacy.staffId,
      subject_id: W.subject,
      class_id: cases.legacy.classId,
      academic_year_id: W.year,
    },
  });
  await seedVersion(prisma, 'governed');
  await seedVersion(prisma, 'ended');
  await seedVersion(prisma, 'ended', { versionNo: 2, ends: true });
  await seedVersion(prisma, 'notYetInForce', { effectiveFrom: FUTURE });
  await seedVersion(prisma, 'draft', { publish: false });
  // A record of school B, and one of another tenant, that both name a class of
  // school A: nothing in the database refuses them, so the readers must.
  await seedVersion(prisma, 'otherSchoolRecord', { schoolId: W.schoolB });
  await seedVersion(prisma, 'otherTenantRecord', { tenantId: W.otherTenant });
}
