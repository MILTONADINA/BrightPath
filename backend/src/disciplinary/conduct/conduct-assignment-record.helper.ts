import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type { ConductDraftKind } from './conduct-assignment.dto';
import { intakeRequestDigest } from './conduct-intake.helper';
import type { ConductActor } from './conduct-live-approver.helper';

export const DRAFT_FAMILY = {
  PURPOSE: 'conduct.purpose_grants',
  MEASURE: 'conduct.safety_appointments',
} as const satisfies Record<ConductDraftKind, ApproverFamily>;

/** Person, school, act and content of one intent. */
export function conductDigest(
  actor: ConductActor,
  school: string,
  act: 'draft' | 'approve' | 'end' | 'publish',
  id: string | null,
  dto: object,
): string {
  const fields = Object.entries(dto)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return intakeRequestDigest([
    actor.tenantId,
    actor.principalId,
    school.toLowerCase(),
    act,
    id,
    fields,
  ]);
}

export async function recordAssignmentAudit(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  kind: ConductDraftKind,
  act: 'drafted' | 'approved' | 'ended',
  row: { id: string; version: number },
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: school,
      user_id: actor.principalId,
      action: `conduct.assignment.${kind.toLowerCase()}.${act}`,
      resource_type: 'conduct_assignment_proposal',
      resource_id: row.id,
      status: 'success',
    },
  });
}
