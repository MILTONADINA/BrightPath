import { q, requireUuid } from './sql-literal';

/**
 * Existence lookups of the seed. Each one is bound to the school (organization)
 * being seeded as well as the tenant: a same-tenant record of another school
 * must not count as "already seeded" for this one.
 */
const ids = (tenantId: string, orgId: string) => ({
  tenant: q(requireUuid('tenant id', tenantId)),
  org: q(requireUuid('organization id', orgId)),
});

export function staffInSchoolSql(userId: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id from staff where tenant_id = ${tenant} and organization_id = ${org} and user_id = ${q(requireUuid('user id', userId))}`;
}

export function studentByAccountSql(userId: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id, admission_number from students where tenant_id = ${tenant} and organization_id = ${org} and profile_id = ${q(requireUuid('student user id', userId))}`;
}

export function studentByAdmissionSql(admissionNumber: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id from students where tenant_id = ${tenant} and organization_id = ${org} and admission_number = ${q(admissionNumber)}`;
}

/** student_enrollments has no organization column: the school is the student's. */
export function activeEnrollmentSql(studentId: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  const student = q(requireUuid('student id', studentId));
  return `select e.id from student_enrollments e join students s on s.id = e.student_id and s.tenant_id = e.tenant_id where e.tenant_id = ${tenant} and s.organization_id = ${org} and e.student_id = ${student} and e.deleted_at is null`;
}

/** The class belongs to one school already; the order makes "the first section" the same row on every run. */
export function firstSectionSql(classId: string, tenantId: string): string {
  return `select id from class_sections where tenant_id = ${q(requireUuid('tenant id', tenantId))} and class_id = ${q(requireUuid('class id', classId))} order by created_at, id limit 1`;
}

/**
 * An invoice's school is its own organization_id, the column GET /finance/overdue-fees
 * filters on (see ownOverdueSql), and it must agree with the student's school.
 * An invoice without one is not found, so the seed fails loudly instead of
 * counting a record the backend scopes differently.
 */
export function invoiceInSchoolSql(invoiceNumber: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select i.id from invoices i join students s on s.id = i.student_id and s.tenant_id = i.tenant_id where i.tenant_id = ${tenant} and i.organization_id = ${org} and s.organization_id = ${org} and i.invoice_number = ${q(invoiceNumber)}`;
}

/** The class-subject link is unique per (class_section_id, subject_id); the teacher is only its payload. */
export function classSubjectSql(sectionId: string, subjectId: string, tenantId: string): string {
  return `select teacher_id from class_subjects where tenant_id = ${q(requireUuid('tenant id', tenantId))} and class_section_id = ${q(requireUuid('class section id', sectionId))} and subject_id = ${q(requireUuid('subject id', subjectId))}`;
}

/** The tenant's academic year of that name, with its is_current flag ('true' or 'false'). */
export function yearByNameSql(tenantId: string, name: string): string {
  return `select id, is_current::text from academic_years where tenant_id = ${q(requireUuid('tenant id', tenantId))} and name = ${q(name)}`;
}

/** Marks the year current, but only while no other year of the tenant is. */
export function setYearCurrentSql(yearId: string, tenantId: string): string {
  const tenant = q(requireUuid('tenant id', tenantId));
  const year = q(requireUuid('academic year id', yearId));
  return `update academic_years set is_current = true where id = ${year} and tenant_id = ${tenant} and not exists (select 1 from academic_years o where o.tenant_id = ${tenant} and o.is_current and o.id <> ${year});`;
}
