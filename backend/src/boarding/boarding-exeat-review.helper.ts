import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import { currentLeavePolicyVersion } from './boarding-leave-policy.helper';
import {
  appendLeaveDecisionVersion,
  assertNotOriginalDecider,
} from './boarding-leave-decision-version.helper';
import {
  isLeaveDecisionReplay,
  leaveDecisionDigest,
  type LeaveDecisionIntent,
} from './boarding-leave-decision-intent.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

/**
 * Leave-request decisions (BP-BOARDING-LEAVE-APPROVE-001). Approval is granted
 * only against the custody facts the request was judged on: a changed custody
 * or a missing review refuses with a typed code and leaves the request pending
 * for a fresh human review. A parent message or a requested time is never an
 * input to these functions.
 */

const PENDING_MESSAGE = 'Request is no longer pending';

/** Refusal body: a stable code the clients can branch on, plus a human message. */
function custodyRefusal(code: string, message: string) {
  return new ConflictException({ code, message });
}

export async function approveExeatWithCustodyCheck(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  approverId: string,
  scope: ActorOrganizationScope,
  intent: LeaveDecisionIntent,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const digest = leaveDecisionDigest({
    actorId: approverId,
    leaveId: id,
    decision: 'APPROVE',
    reason: null,
    custodySnapshotRef: intent.custodySnapshotRef,
  });
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: {
        student_id: true,
        status: true,
        custody_fingerprint: true,
        policy_version: true,
      },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const replay = await isLeaveDecisionReplay(
      tx,
      tenantId,
      id,
      intent.intentId,
      digest,
    );
    if (replay) {
      return tx.exeat_requests.findFirst({
        where: { id, tenant_id: tenantId, students },
      });
    }
    if (request.status !== 'pending') {
      throw new ConflictException(PENDING_MESSAGE);
    }
    await lockLiveBoardingStudent(tx, request.student_id, tenantId);
    const current = await computeLeaveCustodyFingerprint(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    const policy = await currentLeavePolicyVersion(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    if (!request.custody_fingerprint) {
      throw custodyRefusal(
        'CUSTODY_REVIEW_REQUIRED',
        'Custody has not been reviewed for this request',
      );
    }
    if (request.custody_fingerprint !== current) {
      throw custodyRefusal(
        'CUSTODY_CHANGED',
        'Custody changed since this request was filed; fresh review required',
      );
    }
    if (intent.custodySnapshotRef !== current) {
      throw custodyRefusal(
        'CUSTODY_CHANGED',
        'Custody differs from the snapshot the approver reviewed; fresh review required',
      );
    }
    if (request.policy_version === null) {
      throw custodyRefusal(
        'POLICY_REVIEW_REQUIRED',
        'Policy has not been reviewed for this request',
      );
    }
    if (request.policy_version !== policy) {
      throw custodyRefusal(
        'POLICY_CHANGED',
        'School policy changed since this request was reviewed; fresh review required',
      );
    }
    await assertNotOriginalDecider(tx, tenantId, id, approverId);
    const transitioned = await tx.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'pending',
        custody_fingerprint: current,
        policy_version: policy,
        students,
      },
      data: {
        status: 'approved',
        approved_by: approverId,
        approved_at: new Date(),
      },
    });
    if (transitioned.count === 0) {
      throw new ConflictException(PENDING_MESSAGE);
    }
    await appendLeaveDecisionVersion(tx, {
      tenantId,
      leaveId: id,
      kind: 'DECISION',
      outcome: 'APPROVED',
      reason: 'Approved after custody and policy review',
      decidedBy: approverId,
      baseVersion: null,
      priorDecidedBy: null,
      intentId: intent.intentId,
      effectDigest: digest,
    });
    return tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  });
}

/**
 * Records a human custody review of a pending request: the reviewer
 * acknowledges the current custody facts and a reason. Only then can approval
 * succeed against them.
 */
export async function recordCustodyReview(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  reason: string,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const students = boardingStudentWhere(tenantId, scope);
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: { student_id: true, status: true },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    if (request.status !== 'pending') {
      throw new ConflictException(PENDING_MESSAGE);
    }
    await lockLiveBoardingStudent(tx, request.student_id, tenantId);
    const current = await computeLeaveCustodyFingerprint(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    const policy = await currentLeavePolicyVersion(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    const transitioned = await tx.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'pending', students },
      data: {
        custody_fingerprint: current,
        custody_reviewed_at: new Date(),
        custody_review_reason: reason,
        policy_version: policy,
      },
    });
    if (transitioned.count === 0) {
      throw new ConflictException(PENDING_MESSAGE);
    }
    return tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  });
}

/**
 * Rejects a pending request. The rejection reason stays on the row and the
 * rejection is recorded as a decision version so a later appeal can name the
 * original decider.
 */
export async function rejectExeatWithHistory(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorId: string,
  reason: string,
  scope: ActorOrganizationScope,
  intent: LeaveDecisionIntent,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const digest = leaveDecisionDigest({
    actorId,
    leaveId: id,
    decision: 'REJECT',
    reason,
    custodySnapshotRef: null,
  });
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: { id: true, status: true },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const replay = await isLeaveDecisionReplay(
      tx,
      tenantId,
      id,
      intent.intentId,
      digest,
    );
    if (replay) {
      return tx.exeat_requests.findFirst({
        where: { id, tenant_id: tenantId, students },
      });
    }
    await assertNotOriginalDecider(tx, tenantId, id, actorId);
    const transitioned = await tx.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'pending', students },
      data: { status: 'rejected', rejection_reason: reason },
    });
    if (transitioned.count === 0) {
      throw new ConflictException(PENDING_MESSAGE);
    }
    await appendLeaveDecisionVersion(tx, {
      tenantId,
      leaveId: id,
      kind: 'DECISION',
      outcome: 'REJECTED',
      reason,
      decidedBy: actorId,
      baseVersion: null,
      priorDecidedBy: null,
      intentId: intent.intentId,
      effectDigest: digest,
    });
    return tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  });
}
