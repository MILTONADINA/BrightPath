import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

export type MedicalWriteAction = 'CREATE' | 'UPDATE' | 'DELETE';

/** audit_logs.resource_type used by every medical-record audit row. */
const RESOURCE = 'MedicalRecord';

/**
 * The medical columns of public.student_medical_records
 * (backend/prisma/schema.prisma:4491-4501).
 *
 * Only their NAMES ever reach audit_logs.changes — never their values.
 * `changes` is echoed verbatim into the activity feeds
 * (analytics/activity-feed.service.ts, teacher/teacher-activity.service.ts),
 * so copying a value here would republish decrypted medical PII to a wider
 * audience than the medical-records route itself authorises. The existing READ
 * convention is the same: `changes: { category }`, no record content.
 */
const MEDICAL_FIELDS = [
  'blood_group',
  'genotype',
  'known_allergies',
  'current_medications',
  'medical_conditions',
  'disabilities',
  'immunization_status',
  'insurance_provider',
  'insurance_policy_number',
  'emergency_medical_contact',
  'special_dietary_requirements',
] as const;

function asRecord(source: object | null | undefined): Record<string, unknown> {
  return (source ?? {}) as Record<string, unknown>;
}

/**
 * Names of the medical fields that actually hold data. On a DELETE this is the
 * only surviving description of what the hard delete destroyed.
 */
export function populatedMedicalFields(
  source: object | null | undefined,
): string[] {
  const rec = asRecord(source);
  return MEDICAL_FIELDS.filter(
    (f) => rec[f] !== undefined && rec[f] !== null && rec[f] !== '',
  );
}

/**
 * Names of the medical fields the caller explicitly blanked (null or ''), i.e.
 * a PATCH that destroys previously-recorded clinical data in place. Absent keys
 * are untouched by the service and are NOT reported.
 */
export function clearedMedicalFields(
  source: object | null | undefined,
): string[] {
  const rec = asRecord(source);
  return MEDICAL_FIELDS.filter(
    (f) => f in rec && (rec[f] === null || rec[f] === ''),
  );
}

/**
 * Audit facade for the medical-records route. Reads and writes both go through
 * AuditService.logAwait (AWAITED, never fire-and-forget):
 *  - a READ of medical PII has no mutation row as evidence;
 *  - a DELETE here is a HARD delete (student_medical_records has no deleted_at
 *    column), so after it runs the audit row is the ONLY evidence the record
 *    ever existed;
 *  - and on Vercel serverless a post-response fire-and-forget write is dropped
 *    when the instance freezes.
 */
export function medicalAudit(audit: AuditService) {
  const actor = (req: Request) => ({
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    resourceType: RESOURCE,
  });

  return {
    read: (req: Request, category: string, studentId?: string) =>
      audit.logAwait({
        ...actor(req),
        action: 'READ' as const,
        resourceId: studentId,
        changes: { category },
      }),

    write: (
      req: Request,
      action: MedicalWriteAction,
      studentId: string,
      source: object | null | undefined,
    ) => {
      const changes: Record<string, unknown> = {
        fields: populatedMedicalFields(source),
      };
      // Only an UPDATE can blank a column that already held data; on CREATE an
      // empty field was never populated and on DELETE the whole row goes.
      if (action === 'UPDATE') {
        const cleared = clearedMedicalFields(source);
        if (cleared.length > 0) changes.cleared = cleared;
      }
      // Flags the row as describing an IRREVERSIBLE destruction — there is no
      // deleted_at column to restore from.
      if (action === 'DELETE') changes.hardDelete = true;

      return audit.logAwait({
        ...actor(req),
        action,
        resourceId: studentId,
        changes,
      });
    },
  };
}
