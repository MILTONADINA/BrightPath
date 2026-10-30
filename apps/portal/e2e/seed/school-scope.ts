import { q, requireUuid } from './sql-literal';

/**
 * Existence lookups of the seed. Each one is bound to the school (organization)
 * being seeded as well as the tenant: a same-tenant record of another school
 * must not count as "already seeded" for this one. A soft-deleted record
 * (deleted_at set) never counts either: the API treats it as gone.
 */
const ids = (tenantId: string, orgId: string) => ({
  tenant: q(requireUuid('tenant id', tenantId)),
  org: q(requireUuid('organization id', orgId)),
});

export function staffInSchoolSql(userId: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id from staff where tenant_id = ${tenant} and organization_id = ${org} and user_id = ${q(requireUuid('user id', userId))} and deleted_at is null`;
}

export function studentByAccountSql(userId: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id, admission_number from students where tenant_id = ${tenant} and organization_id = ${org} and profile_id = ${q(requireUuid('student user id', userId))} and deleted_at is null`;
}

export function studentByAdmissionSql(admissionNumber: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select id, coalesce(profile_id::text, '') from students where tenant_id = ${tenant} and organization_id = ${org} and admission_number = ${q(admissionNumber)} and deleted_at is null`;
}

/**
 * The student's current placement in THIS class section and academic year.
 * student_enrollments has no organization column: the school is the student's.
 * A placement in another section or year, a withdrawn one or a deleted one is
 * not "already placed": the seed then asks for the placement and the API
 * answers (or refuses) it.
 */
export function activeEnrollmentSql(studentId: string, tenantId: string, orgId: string, sectionId: string, yearId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  const student = q(requireUuid('student id', studentId));
  return `select e.id from student_enrollments e join students s on s.id = e.student_id and s.tenant_id = e.tenant_id where e.tenant_id = ${tenant} and s.organization_id = ${org} and e.student_id = ${student} and e.class_section_id = ${q(requireUuid('class section id', sectionId))} and e.academic_year_id = ${q(requireUuid('academic year id', yearId))} and e.status = 'enrolled' and e.deleted_at is null`;
}

/**
 * A student found by admission number must be the account the seed means: the
 * primary student carries the student account's profile id, a sibling carries
 * none. `stored` is the profile_id column as '' for NULL.
 */
export function assertStudentProfile(stored: string | undefined, expectedUserId: string | undefined, admissionNumber: string): void {
  if ((stored ?? '') !== (expectedUserId ?? '')) {
    throw new Error(`The student with admission number ${admissionNumber} belongs to another account than the seed means; fix or remove the row before seeding.`);
  }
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
  return `select i.id from invoices i join students s on s.id = i.student_id and s.tenant_id = i.tenant_id where i.tenant_id = ${tenant} and i.organization_id = ${org} and s.organization_id = ${org} and i.invoice_number = ${q(invoiceNumber)} and i.deleted_at is null`;
}

/**
 * The class-subject link of a (class_section_id, subject_id) pair; the teacher is only its payload.
 * The baseline has a unique index on the pair (class_subjects_class_section_id_subject_id_key), so it
 * is the lookup key: at most one row matches. teacher_id is NULL after releaseIdentitySql (ON DELETE SET NULL on
 * public.users); a lone NULL (or '') column prints as an empty line that parseRows drops, which reads as
 * "no link". The constant 'link' marker keeps the row non-empty: row[0] is the marker, row[1] the teacher ('' when released).
 */
export function classSubjectSql(sectionId: string, subjectId: string, tenantId: string): string {
  return `select 'link', coalesce(teacher_id::text, '') from class_subjects where tenant_id = ${q(requireUuid('tenant id', tenantId))} and class_section_id = ${q(requireUuid('class section id', sectionId))} and subject_id = ${q(requireUuid('subject id', subjectId))}`;
}

/** Gives a class-subject link whose teacher was released (NULL) to the re-seeded teacher; a link of another teacher is never matched. */
export function claimClassSubjectSql(sectionId: string, subjectId: string, tenantId: string, teacherId: string): string {
  return `update class_subjects set teacher_id = ${q(requireUuid('teacher id', teacherId))} where tenant_id = ${q(requireUuid('tenant id', tenantId))} and class_section_id = ${q(requireUuid('class section id', sectionId))} and subject_id = ${q(requireUuid('subject id', subjectId))} and teacher_id is null;`;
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

/** School and student of an invoice, for the check after the seed created or found it. */
export function invoiceFactsSql(invoiceId: string, tenantId: string): string {
  return `select coalesce(organization_id::text, ''), student_id from invoices where id = ${q(requireUuid('invoice id', invoiceId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))}`;
}

export function assertInvoiceFacts(row: string[] | undefined, orgId: string, studentId: string, invoiceNumber: string): void {
  if (row === undefined || row[0] !== orgId || row[1] !== studentId) {
    throw new Error(`Invoice ${invoiceNumber} is not an invoice of the seeded student in the seeded school; fix or remove it before seeding.`);
  }
}
