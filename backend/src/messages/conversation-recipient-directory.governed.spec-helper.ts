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

/**
 * Rows no constraint refuses, each reachable only if one tie of a governed
 * branch is missing. Every guardian named here is one a reader must not offer,
 * apart from the two controls that show the records are live.
 */
export const foreign = {
  // A class of school A taught under a subject of another department.
  sharedRoll: { ...at(7), otherSubject: uuid(1800) },
  // A learner of school B enrolled in that class of school A.
  schoolBGuardian: uuid(1801),
  // A class whose governed record names another tenant's subject.
  foreignSubject: { ...at(8), subject: uuid(1802) },
  // Sections under the governed class: another tenant's, and a closed one.
  otherTenantSectionGuardian: uuid(1803),
  inactiveSectionGuardian: uuid(1804),
};

/** One more learner and guardian on a given section. */
async function seedFamily(
  prisma: PrismaService,
  n: number,
  guardian: string,
  options: { school: string; sectionId: string },
) {
  const student = uuid(n);
  const guardianRow = uuid(n + 1);
  await prisma.students.create({
    data: {
      id: student,
      tenant_id: W.tenant,
      organization_id: options.school,
      admission_number: `foreign-${n}`,
      first_name: 'Foreign',
      last_name: 'Learner',
    },
  });
  await prisma.student_enrollments.create({
    data: {
      tenant_id: W.tenant,
      student_id: student,
      academic_year_id: W.year,
      grade_level_id: uuid(72),
      class_section_id: options.sectionId,
      status: 'enrolled',
      enrollment_date: new Date('2026-01-05'),
    },
  });
  await seedPerson(prisma, guardian, `Guardian-${n}`, 'parent', options.school);
  await prisma.guardians.create({
    data: {
      id: guardianRow,
      tenant_id: W.tenant,
      user_id: guardian,
      first_name: `Guardian-${n}`,
      last_name: 'Synthetic',
      phone_primary: '0',
    },
  });
  await prisma.student_guardians.create({
    data: {
      tenant_id: W.tenant,
      student_id: student,
      guardian_id: guardianRow,
      relationship: 'guardian',
    },
  });
}

/** A teacher at school A with a published assignment of this subject. */
async function seedGoverned(
  prisma: PrismaService,
  ids: ReturnType<typeof at>,
  subjectId: string,
  roleSchool: string | null,
) {
  await seedPerson(
    prisma,
    ids.teacher,
    `T-${ids.classId}`,
    'teacher',
    roleSchool,
  );
  await prisma.staff.create({
    data: {
      id: ids.staffId,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      user_id: ids.teacher,
      staff_number: ids.staffId.slice(-4),
      employee_type: 'teaching',
      designation: 'Teacher',
      gender: 'unspecified',
      phone: '0',
      hire_date: new Date('2025-01-01'),
    },
  });
  const version = await prisma.school_record_versions.create({
    data: {
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      family: 'staff_subject_assignment',
      record_key: `${ids.staffId}:${subjectId}:${ids.classId}:${W.year}`,
      version_no: 1,
      staff_id: ids.staffId,
      subject_id: subjectId,
      class_id: ids.classId,
      academic_year_id: W.year,
      subject_user_id: ids.teacher,
      effective_from: PAST,
      reason: 'synthetic',
      drafted_by: W.drafterUser,
      intent_id: randomUUID(),
      intent_digest: 'synthetic',
    },
  });
  await prisma.school_record_publications.create({
    data: {
      version_id: version.id,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      published_by: W.approverUser,
      intent_id: version.id,
    },
  });
}

/** Call after `seedMessageReaders`. */
export async function seedForeignRows(prisma: PrismaService) {
  const { sharedRoll, foreignSubject } = foreign;
  await prisma.$executeRawUnsafe("SET session_replication_role = 'replica'");
  for (const [id, tenant_id, department_id] of [
    [sharedRoll.otherSubject, W.tenant, W.deptLegacy],
    [foreignSubject.subject, W.otherTenant, W.deptA],
  ]) {
    await prisma.subjects.create({
      data: {
        id,
        tenant_id,
        name: id.slice(-4),
        code: id.slice(-4),
        department_id,
      },
    });
  }
  await seedClass(prisma, 'sharedRoll', 7);
  // A tenant-wide role, so only the governed school tie can keep them out.
  await seedGoverned(prisma, sharedRoll, sharedRoll.otherSubject, null);
  await seedFamily(prisma, 1820, foreign.schoolBGuardian, {
    school: W.schoolB,
    sectionId: sharedRoll.section,
  });

  await seedClass(prisma, 'foreignSubject', 8);
  await seedGoverned(prisma, foreignSubject, foreignSubject.subject, W.schoolA);

  for (const [n, guardian, tenant_id, is_active] of [
    [1830, foreign.otherTenantSectionGuardian, W.otherTenant, true],
    [1840, foreign.inactiveSectionGuardian, W.tenant, false],
  ] as const) {
    const sectionId = uuid(n + 2);
    await prisma.class_sections.create({
      data: {
        id: sectionId,
        tenant_id,
        class_id: cases.governed.classId,
        name: `s-${n}`,
        is_active,
      },
    });
    await seedFamily(prisma, n, guardian, { school: W.schoolA, sectionId });
  }
  await prisma.$executeRawUnsafe("SET session_replication_role = 'origin'");
}
