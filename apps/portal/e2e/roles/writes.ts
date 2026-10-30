import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { q, requireUuid } from '../seed/sql-literal';
import type { ApiOutcome } from './support';

/** Short random suffix: every record a write test creates is unique, so a re-run never collides with an earlier one. */
export const unique = (): string => randomUUID().slice(0, 8);

export function expect2xx(res: ApiOutcome, what: string): void {
  expect(res.status >= 200 && res.status < 300, `${what}: HTTP ${res.status} ${res.text.slice(0, 200)}`).toBe(true);
}

/** The id of a record a 2xx create answered with; anything but a UUID fails the test. */
export function createdId(res: ApiOutcome, what: string): string {
  expect2xx(res, what);
  let id: unknown;
  try {
    id = (JSON.parse(res.text) as { data?: { id?: unknown } }).data?.id;
  } catch {
    id = undefined; // a non-JSON body is not a created record
  }
  return requireUuid(`${what} id`, typeof id === 'string' ? id : undefined);
}

type Defer = (label: string, run: () => Promise<void>) => void;

/**
 * Run a write test and then undo what it created, newest first. A cleanup that
 * fails fails the test (a silent leftover would make the next run depend on
 * this one); when the body also failed, the body's failure is the one thrown.
 */
export async function withCleanup(body: (defer: Defer) => Promise<void>): Promise<void> {
  const cleanups: { label: string; run: () => Promise<void> }[] = [];
  let failure: Error | undefined;
  try {
    await body((label, run) => { cleanups.push({ label, run }); });
  } catch (error) {
    failure = error instanceof Error ? error : new Error(String(error));
  }
  const problems: string[] = [];
  for (const cleanup of cleanups.reverse()) {
    try {
      await cleanup.run();
    } catch (error) {
      problems.push(`${cleanup.label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failure) throw failure;
  expect(problems, 'cleanup of the records the test created').toEqual([]);
}

/**
 * Removal of the placement rows a write test created for a student it created
 * itself. Soft-deleting a student never touches enrollment_history, and the
 * placement service counts open rows against the class capacity, so a row left
 * behind by every run would eventually make POST /academic/enrollment answer
 * "Class is at full capacity". Scoped to the tenant and to that one student.
 */
export function deletePlacementsSql(studentId: string, tenantId: string): string {
  return `delete from enrollment_history where tenant_id = ${q(requireUuid('tenant id', tenantId))} and student_id = ${q(requireUuid('student id', studentId))} returning id`;
}

/** Number of placement rows of one student of one tenant: the proof that a 201 from POST /academic/enrollment wrote one. */
export function placementCountSql(studentId: string, tenantId: string): string {
  return `select count(*) from enrollment_history where tenant_id = ${q(requireUuid('tenant id', tenantId))} and student_id = ${q(requireUuid('student id', studentId))}`;
}

/** Prefix of every invoice number a write test creates; the removal below refuses any other invoice. */
export const WRITE_INVOICE_PREFIX = 'E2E-INV-W';

/**
 * Removal of an invoice a write test created and cancelled. A cancelled invoice
 * stays in GET /finance/invoices, which the list-leak check reads page by page
 * (collectPages), so leftovers would push the seeded invoice off that page. Items and
 * allocations cascade; payments keep their row (invoice_id is set to null).
 * Scoped to the tenant, the id and the test-only number prefix.
 */
export function deleteWriteInvoiceSql(invoiceId: string, tenantId: string): string {
  return `delete from invoices where id = ${q(requireUuid('invoice id', invoiceId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))} and invoice_number like ${q(`${WRITE_INVOICE_PREFIX}%`)} returning id`;
}

/**
 * Read-backs of what the DELETE endpoints leave behind. Each returns `select count(*)`, so the answer is '1' when
 * the described state holds and '0' when it does not; tenant and id are both in the predicate.
 */
const scoped = (table: string, id: string, tenantId: string, extra: string): string =>
  `select count(*) from ${table} where id = ${q(requireUuid(`${table} id`, id))} and tenant_id = ${q(requireUuid('tenant id', tenantId))} and ${extra}`;

/** DELETE /students/:id soft-deletes: the row stays, stamped deleted_at. */
export const softDeletedStudentCountSql = (studentId: string, tenantId: string): string => scoped('students', studentId, tenantId, 'deleted_at is not null');

/** DELETE /classes/:id deactivates: the row stays with is_active = false. */
export const inactiveClassCountSql = (classId: string, tenantId: string): string => scoped('classes', classId, tenantId, 'is_active = false');

/** DELETE /staff/:id offboards: the row stays, stamped deleted_at and terminated. */
export const offboardedStaffCountSql = (staffId: string, tenantId: string): string =>
  scoped('staff', staffId, tenantId, "deleted_at is not null and employment_status = 'terminated'");

/** Number of guardian links between one student and one guardian of one tenant (1 after POST /guardians/link, 0 after the unlink). */
export const guardianLinkCountSql = (studentId: string, guardianId: string, tenantId: string): string =>
  `select count(*) from student_guardians where student_id = ${q(requireUuid('student id', studentId))} and guardian_id = ${q(requireUuid('guardian id', guardianId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))}`;
