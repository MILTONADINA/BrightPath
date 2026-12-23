/**
 * TEST support: two schools of one tenant and one school of another, with the
 * people the governed school record scenarios need. Seeded through Prisma so
 * the fake and the migrated database hold the same rows.
 */
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  SchoolRecordActor,
  SchoolRecordApprovers,
  SchoolRecordDrafters,
  SchoolRecordFamily,
} from './school-record.types';

// The letters matter: an upper-case form must differ from the lower-case one.
export const uuid = (n: number) =>
  `abcdef00-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const W = {
  tenant: uuid(1),
  otherTenant: uuid(2),
  schoolA: uuid(11),
  schoolB: uuid(12),
  otherSchool: uuid(13),
  drafterUser: uuid(21),
  memberUser: uuid(22),
  approverUser: uuid(23),
  drafterBUser: uuid(24),
  otherUser: uuid(25),
  drafter: uuid(31),
  member: uuid(32),
  drafterB: uuid(34),
  other: uuid(35),
  deptA: uuid(41),
  deptB: uuid(42),
  deptLegacy: uuid(43),
  subject: uuid(51),
  subjectLegacy: uuid(52),
  classA: uuid(61),
  classB: uuid(62),
  year: uuid(71),
  studentA: uuid(81),
  studentB: uuid(82),
  milestoneLegacy: uuid(91),
} as const;

export const actor = (userId: string, tenantId: string = W.tenant) =>
  ({ tenantId, userId }) satisfies SchoolRecordActor;

export const drafter = actor(W.drafterUser);
export const approver = actor(W.approverUser);

/** Named approvers as `school|family|person`. */
export class NamedApprovers implements SchoolRecordApprovers {
  readonly named = new Set<string>();
  name(school: string, family: SchoolRecordFamily, person: string) {
    this.named.add(`${school}|${family}|${person}`);
    return this;
  }
  isNamedApprover(school: string, family: SchoolRecordFamily, person: string) {
    return Promise.resolve(this.named.has(`${school}|${family}|${person}`));
  }
}

/** Drafting schools per `tenant|person`. */
export class Drafters implements SchoolRecordDrafters {
  constructor(private readonly held: Record<string, string[]>) {}
  draftingSchools(tenantId: string, userId: string) {
    return Promise.resolve(this.held[`${tenantId}|${userId}`] ?? []);
  }
}

export async function seedWorld(prisma: PrismaService) {
  const person = (
    id: string,
    userId: string,
    school: string,
    tenant: string = W.tenant,
  ) =>
    prisma.staff.create({
      data: {
        id,
        tenant_id: tenant,
        organization_id: school,
        user_id: userId,
        staff_number: id.slice(-4),
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'unspecified',
        phone: '0',
        hire_date: new Date('2025-01-01'),
      },
    });
  for (const [id, name] of [
    [W.tenant, 'one'],
    [W.otherTenant, 'two'],
  ]) {
    await prisma.tenants.create({
      data: {
        id,
        name,
        type: 'school',
        slug: `tenant-${name}`,
        country_code: 'KE',
      },
    });
  }
  for (const [id, tenant_id] of [
    [W.schoolA, W.tenant],
    [W.schoolB, W.tenant],
    [W.otherSchool, W.otherTenant],
  ]) {
    await prisma.organizations.create({
      data: { id, tenant_id, name: `School ${id.slice(-2)}`, type: 'school' },
    });
  }
  for (const id of [
    W.drafterUser,
    W.memberUser,
    W.approverUser,
    W.drafterBUser,
    W.otherUser,
  ]) {
    await prisma.public_users.create({
      data: {
        id,
        email: `${id.slice(-2)}@example.test`,
        first_name: 'Synthetic',
        last_name: 'Person',
      },
    });
  }
  await person(W.drafter, W.drafterUser, W.schoolA);
  await person(W.member, W.memberUser, W.schoolA);
  await person(W.drafterB, W.drafterBUser, W.schoolB);
  await person(W.other, W.otherUser, W.otherSchool, W.otherTenant);
  const department = (id: string, school: string, name: string) =>
    prisma.departments.create({
      data: { id, tenant_id: W.tenant, organization_id: school, name },
    });
  await department(W.deptA, W.schoolA, 'Department A');
  await department(W.deptB, W.schoolB, 'Department B');
  await department(W.deptLegacy, W.schoolA, 'Department with an old row');
  await prisma.staff_departments.create({
    data: {
      tenant_id: W.tenant,
      staff_id: W.member,
      department_id: W.deptLegacy,
    },
  });
  for (const [id, name, department_id] of [
    [W.subject, 'Mathematics', W.deptA],
    [W.subjectLegacy, 'History', W.deptA],
  ]) {
    await prisma.subjects.create({
      data: {
        id,
        tenant_id: W.tenant,
        name,
        code: id.slice(-2),
        department_id,
      },
    });
  }
  for (const [id, organization_id] of [
    [W.classA, W.schoolA],
    [W.classB, W.schoolB],
  ]) {
    await prisma.classes.create({
      data: {
        id,
        tenant_id: W.tenant,
        organization_id,
        academic_year_id: W.year,
        grade_level_id: uuid(72),
        name: id.slice(-2),
      },
    });
  }
  await prisma.academic_years.create({
    data: {
      id: W.year,
      tenant_id: W.tenant,
      name: '2026',
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-12-01'),
      status: 'active',
    },
  });
  await prisma.staff_subject_assignments.create({
    data: {
      tenant_id: W.tenant,
      staff_id: W.member,
      subject_id: W.subjectLegacy,
    },
  });
  // Milestones: the drafter teaches at school A; one learner per school and
  // one definition that already existed before the lifecycle.
  await prisma.profiles.create({
    data: { id: W.drafterUser, tenant_id: W.tenant },
  });
  await prisma.user_roles.create({
    data: {
      user_id: W.drafterUser,
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      role: 'teacher',
    },
  });
  for (const [id, organization_id] of [
    [W.studentA, W.schoolA],
    [W.studentB, W.schoolB],
  ]) {
    await prisma.students.create({
      data: {
        id,
        tenant_id: W.tenant,
        organization_id,
        admission_number: id.slice(-2),
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
  }
  await prisma.developmental_milestones.create({
    data: {
      id: W.milestoneLegacy,
      tenant_id: W.tenant,
      domain: 'existing',
      milestone_name: 'Existing definition',
      age_range_months_min: 1,
      age_range_months_max: 2,
    },
  });
}
