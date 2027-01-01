import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  securityIntentDigest,
  auditSecurityOperation,
  type SecurityActor,
} from './security-operations.helper';
import {
  assertLifecycleId,
  invalidLifecycleCommand,
  lifecycleConflict,
  lifecycleScope,
  validAuthorityReference,
} from './security-governed-lifecycle.helper';
import type {
  RoundAssignmentIssue,
  RoundAssignmentRevocation,
} from './security-round-assignment-lifecycle.helper';

export function validateRoundRevocation(command: RoundAssignmentRevocation) {
  assertLifecycleId(command.id);
  assertLifecycleId(command.assignmentId);
  if (
    !validAuthorityReference(command.reasonReference) ||
    !validAuthorityReference(command.evidenceReference)
  )
    invalidLifecycleCommand();
}

export async function appendRoundAssignment(
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  command: RoundAssignmentIssue,
  now: Date,
  pairDigest?: string,
) {
  const scope = lifecycleScope(actor);
  const digest =
    pairDigest ??
    securityIntentDigest('security.round.assignment.issue', actor, command);
  const prior = await tx.security_round_assignments.findFirst({
    where: { ...scope, id: command.id },
  });
  if (prior) {
    await requireReceipt(tx, actor, command.id, digest);
    return { assignment: prior, replayed: true };
  }
  // A round is issued on only at the school it records; one written before the
  // school was recorded is issued on nowhere.
  const round = await tx.security_rounds.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      id: command.roundId,
    },
    select: { id: true },
  });
  if (!round)
    throw Object.assign(
      new ConflictException({ code: 'SECURITY_ROUND_SCHOOL_NOT_RECORDED' }),
      { provenNoEffect: true },
    );
  const occupied = await tx.security_round_assignments.findFirst({
    where: {
      ...scope,
      round_id: command.roundId,
      officer_id: command.officerId,
    },
    select: { id: true },
  });
  // The pre-existing round/officer unique identity is not rewritten or relaxed.
  if (occupied) lifecycleConflict();
  const assignment = await tx.security_round_assignments.create({
    data: {
      ...scope,
      id: command.id,
      round_id: command.roundId,
      officer_id: command.officerId,
      window_start: new Date(command.windowStart),
      window_end: new Date(command.windowEnd),
      required_checkpoints: command.requiredCheckpoints,
      completion_rule: command.completionRule,
      created_by: actor.userId,
      created_at: now,
    },
  });
  await auditSecurityOperation(tx, actor, {
    action: 'security.round.assignment.issue',
    resourceType: 'SecurityRoundAssignment',
    resourceId: command.id,
    changes: {
      request_digest: digest,
      reason_reference: command.reasonReference,
      evidence_reference: command.evidenceReference,
    },
  });
  return { assignment, replayed: false };
}

export async function appendRoundRevocation(
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  command: RoundAssignmentRevocation,
  now: Date,
  pairDigest?: string,
) {
  const scope = lifecycleScope(actor);
  const digest =
    pairDigest ??
    securityIntentDigest('security.round.assignment.revoke', actor, command);
  const prior = await tx.security_round_assignment_revocations.findFirst({
    where: { ...scope, assignment_id: command.assignmentId },
  });
  if (prior) {
    if (
      prior.id !== command.id ||
      prior.request_digest !== digest ||
      prior.revoked_by !== actor.userId
    )
      lifecycleConflict();
    return { revocation: prior, replayed: true };
  }
  const revocation = await tx.security_round_assignment_revocations.create({
    data: {
      ...scope,
      id: command.id,
      assignment_id: command.assignmentId,
      revoked_by: actor.userId,
      effective_at: now,
      reason_reference: command.reasonReference,
      evidence_reference: command.evidenceReference,
      request_digest: digest,
    },
  });
  await auditSecurityOperation(tx, actor, {
    action: 'security.round.assignment.revoke',
    resourceType: 'SecurityRoundAssignment',
    resourceId: command.assignmentId,
    changes: {
      revocation_id: command.id,
      reason_reference: command.reasonReference,
      evidence_reference: command.evidenceReference,
    },
  });
  return { revocation, replayed: false };
}

async function requireReceipt(
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  id: string,
  digest: string,
) {
  const receipt = await tx.audit_logs.findFirst({
    where: {
      tenant_id: actor.tenantId,
      school_id: actor.schoolId,
      user_id: actor.userId,
      action: 'security.round.assignment.issue',
      resource_id: id,
      status: 'success',
    },
    select: { changes: true },
  });
  const changes = receipt?.changes;
  if (
    !changes ||
    typeof changes !== 'object' ||
    Array.isArray(changes) ||
    changes.request_digest !== digest
  )
    lifecycleConflict();
}
