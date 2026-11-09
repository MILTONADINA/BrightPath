import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';

/**
 * Consistent audit entry for every grade mutation. create() logged to the audit
 * trail but update/publish/remove did not, so a grade could be altered, verified,
 * or deleted with no record — the exact tampering an audit trail exists to catch.
 * All grade write paths — including the upsert + bulkUpsert save paths, via
 * logGradeWrite/logGradeWrites below — now route through this so the trail is
 * complete.
 */
type GradeAuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

export function logGradeMutation(
  audit: AuditService,
  tenantId: string,
  userId: string | undefined,
  action: GradeAuditAction,
  resourceId: string,
  changes: Record<string, unknown>,
): void {
  audit.log({
    tenantId,
    userId: userId ?? null,
    action,
    resourceType: 'Grade',
    resourceId,
    changes,
  });
}

/**
 * Best-effort audit for the publish-by-assessments (bulk verify/lock) path.
 * Mirrors GradesCrudService.publishBulk's convention exactly: a single 'UPDATE'
 * with operation:'publish' plus the affected ids — here the assessment ids whose
 * grades were verified/locked. Never throws (logGradeMutation is fire-and-forget).
 */
export function logGradePublish(
  audit: AuditService,
  tenantId: string,
  userId: string | undefined,
  assessmentIds: string[],
): void {
  logGradeMutation(audit, tenantId, userId, 'UPDATE', 'bulk', {
    operation: 'publish',
    assessmentIds,
  });
}

/** Minimal persisted-grade shape the save-path audit needs (structural). */
type GradeWriteRow = {
  id: string;
  tenant_id: string;
  marks_obtained: Prisma.Decimal | number | null;
  letter_grade: string | null;
};

/**
 * The action the save path actually performed: CREATE only for a row the write
 * inserted; UPDATE for a row it changed, including a restored tombstone
 * (INV-DATA-011). Callers derive it from the write, never from the call site.
 */
export type GradeWriteAction = 'CREATE' | 'UPDATE';

export type GradeWriteEntry<T extends GradeWriteRow> = {
  grade: T;
  action: GradeWriteAction;
};

function auditGradeWrite(
  audit: AuditService,
  userId: string | undefined,
  g: GradeWriteRow,
  action: GradeWriteAction,
): void {
  logGradeMutation(audit, g.tenant_id, userId, action, g.id, {
    marksObtained: g.marks_obtained == null ? null : Number(g.marks_obtained),
    letterGrade: g.letter_grade,
  });
}

/**
 * Best-effort audit for the single upsert (save) path. Logs one entry with the
 * action the write performed, then returns the row unchanged so the caller can
 * `return logGradeWrite(...)`.
 */
export function logGradeWrite<T extends GradeWriteRow>(
  audit: AuditService,
  userId: string | undefined,
  grade: T,
  action: GradeWriteAction,
): T {
  auditGradeWrite(audit, userId, grade, action);
  return grade;
}

/**
 * Best-effort audit for the bulkUpsert (save) path. Logs one entry per persisted
 * grade with that row's own action, then returns the rows unchanged (passthrough
 * — return shape preserved).
 */
export function logGradeWrites<T extends GradeWriteRow>(
  audit: AuditService,
  userId: string | undefined,
  entries: GradeWriteEntry<T>[],
): T[] {
  return entries.map(({ grade, action }) => {
    auditGradeWrite(audit, userId, grade, action);
    return grade;
  });
}

/**
 * Best-effort audit for the teacher bulk grade-entry path (TeacherGradesService
 * .saveGrades): one 'UPDATE' entry noting the assessment + how many students'
 * marks were written, so the highest-frequency grade surface is tamper-evident.
 */
export function logGradeSave(
  audit: AuditService,
  tenantId: string,
  userId: string | undefined,
  assessmentId: string,
  count: number,
): void {
  logGradeMutation(audit, tenantId, userId, 'UPDATE', 'bulk', {
    operation: 'save',
    assessmentId,
    count,
  });
}
