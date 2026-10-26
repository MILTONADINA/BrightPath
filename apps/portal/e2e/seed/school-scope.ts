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

/** invoices.organization_id is nullable, so the school is the student's. */
export function invoiceInSchoolSql(invoiceNumber: string, tenantId: string, orgId: string): string {
  const { tenant, org } = ids(tenantId, orgId);
  return `select i.id from invoices i join students s on s.id = i.student_id and s.tenant_id = i.tenant_id where i.tenant_id = ${tenant} and s.organization_id = ${org} and i.invoice_number = ${q(invoiceNumber)}`;
}
