import type { Prisma } from '@prisma/client';
import {
  type AssignmentDecisionInput,
  assignmentConflict,
  type assignmentRequest,
  sameAssignmentRequest,
} from './assignment-lifecycle.helper';

/** A decision's facts as typed columns, on an assignment or an ending row. */
export function decisionColumns(input: AssignmentDecisionInput) {
  return {
    decision_action: input.action as string,
    decision_reason: input.reason,
    evidence_ref: input.evidence_ref,
    evidence_provenance: input.evidence_provenance,
  };
}

interface School {
  tenant_id: string;
  organization_id: string;
}
interface Recorded extends School {
  decision_action: string | null;
  decision_reason: string | null;
  evidence_ref: string | null;
  evidence_provenance: string | null;
}
interface Facts {
  actor_id: string | null;
  prior_id: string | null;
  effective_from: Date;
  effective_to: Date | null;
}
type Request = ReturnType<typeof assignmentRequest>;

/** The same intent with any other request is a conflict, never a replay. */
function assertRecorded(
  row: Recorded,
  facts: Facts,
  subject: Record<string, string | null>,
  request: Request,
): void {
  const recorded = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    actor_id: facts.actor_id,
    ...subject,
    action: row.decision_action,
    prior_id: facts.prior_id,
    effective_from: facts.effective_from.toISOString(),
    effective_to: facts.effective_to?.toISOString() ?? null,
    reason: row.decision_reason,
    evidence_ref: row.evidence_ref,
    evidence_provenance: row.evidence_provenance,
  };
  if (!sameAssignmentRequest(recorded, request)) assignmentConflict();
}

const endingFacts = (row: {
  actor_id: string;
  assignment_id: string;
  effective_at: Date;
}): Facts => ({
  actor_id: row.actor_id,
  prior_id: row.assignment_id,
  effective_from: row.effective_at,
  effective_to: null,
});

interface Dormitory {
  dormitory_id: string;
  staff_user_id: string;
  capability: string;
}
const dormitorySubject = (row: Dormitory) => ({
  dormitory_id: row.dormitory_id,
  staff_user_id: row.staff_user_id,
  capability: row.capability,
});
const boardingFacts = (row: {
  granted_by: string;
  prior_id: string | null;
  granted_at: Date;
  effective_to: Date | null;
}): Facts => ({
  actor_id: row.granted_by,
  prior_id: row.prior_id,
  effective_from: row.granted_at,
  effective_to: row.effective_to,
});

/**
 * The decision this intent already recorded, or null for a new intent. A
 * revocation's receipt is the revoked row's ending; one intent also appends the
 * endings of the replacements it cancelled.
 */
export async function welfareReplay(
  tx: Prisma.TransactionClient,
  school: School,
  input: AssignmentDecisionInput & { intent_id: string },
  request: Request,
) {
  const where = { ...school, intent_id: input.intent_id };
  const issued = await tx.boarding_welfare_assignments.findFirst({ where });
  const ended = await tx.boarding_welfare_assignment_endings.findFirst({
    where,
  });
  if (input.action === 'REVOKE' && ended) {
    const own = await tx.boarding_welfare_assignment_endings.findFirst({
      where: { ...where, assignment_id: input.prior_id! },
    });
    const row =
      own &&
      (await tx.boarding_welfare_assignments.findFirst({
        where: { ...school, id: own.assignment_id },
      }));
    if (!own || !row) assignmentConflict();
    assertRecorded(own, endingFacts(own), dormitorySubject(row), request);
    return own;
  }
  if (input.action !== 'REVOKE' && issued) {
    assertRecorded(
      issued,
      boardingFacts(issued),
      dormitorySubject(issued),
      request,
    );
    return issued;
  }
  if (issued || ended) assignmentConflict();
  return null;
}

export async function placementReplay(
  tx: Prisma.TransactionClient,
  school: School,
  input: AssignmentDecisionInput & { intent_id: string },
  request: Request,
) {
  const where = { ...school, intent_id: input.intent_id };
  const issued = await tx.boarding_placement_assignments.findFirst({ where });
  const ended = await tx.boarding_placement_assignment_endings.findFirst({
    where,
  });
  if (input.action === 'REVOKE' && ended) {
    const own = await tx.boarding_placement_assignment_endings.findFirst({
      where: { ...where, assignment_id: input.prior_id! },
    });
    const row =
      own &&
      (await tx.boarding_placement_assignments.findFirst({
        where: { ...school, id: own.assignment_id },
      }));
    if (!own || !row) assignmentConflict();
    assertRecorded(own, endingFacts(own), dormitorySubject(row), request);
    return own;
  }
  if (input.action !== 'REVOKE' && issued) {
    assertRecorded(
      issued,
      boardingFacts(issued),
      dormitorySubject(issued),
      request,
    );
    return issued;
  }
  if (issued || ended) assignmentConflict();
  return null;
}

const staffSubject = (row: {
  employment_id: string;
  kind: string;
  target_id: string | null;
}) => ({
  employment_id: row.employment_id,
  kind: row.kind,
  target_id: row.target_id,
});

export async function staffReplay(
  tx: Prisma.TransactionClient,
  school: School,
  input: AssignmentDecisionInput & { intent_id: string },
  request: Request,
) {
  const where = { ...school, intent_id: input.intent_id };
  const issued = await tx.hr_staff_assignments.findFirst({ where });
  const ended = await tx.hr_staff_assignment_endings.findFirst({ where });
  if (input.action === 'REVOKE' && ended) {
    const own = await tx.hr_staff_assignment_endings.findFirst({
      where: { ...where, assignment_id: input.prior_id! },
    });
    const row =
      own &&
      (await tx.hr_staff_assignments.findFirst({
        where: { ...school, id: own.assignment_id },
      }));
    if (!own || !row) assignmentConflict();
    assertRecorded(own, endingFacts(own), staffSubject(row), request);
    return own;
  }
  if (input.action !== 'REVOKE' && issued) {
    assertRecorded(
      issued,
      {
        actor_id: issued.actor_id,
        prior_id: issued.prior_id,
        effective_from: issued.effective_from,
        effective_to: issued.effective_to,
      },
      staffSubject(issued),
      request,
    );
    return issued;
  }
  if (issued || ended) assignmentConflict();
  return null;
}
