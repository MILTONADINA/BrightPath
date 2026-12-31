import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceSignalWrite,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import type {
  QrIssueContext,
  QrResponseWrite,
  TertiaryAttendanceEvidenceStore,
} from './tertiary-attendance-evidence-flow.helper';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import { buildCaptureTime } from './tertiary-attendance-capture-time.helper';
import { captureTimeColumns } from './tertiary-attendance-prisma-capture-time.helper';
import {
  attendanceTransaction,
  findReceipt,
  isAssignedLecturer,
  lockSession,
  pinnedPolicy,
  receiptId,
  receiptReceivedAtIso,
  writeReceipt,
  type AttendanceTx,
} from './tertiary-attendance-prisma-access.helper';
import { qrLifetimeSeconds } from './tertiary-attendance-prisma-bodies.helper';
import { conflict, notFound } from './tertiary-attendance-prisma-values.helper';

/** Evidence only: nothing here writes or changes an attendance decision. */
export class PrismaTertiaryAttendanceSignals
  implements
    Pick<TertiaryAttendanceStore, 'appendSignal'>,
    Pick<TertiaryAttendanceEvidenceStore, 'qrIssueContext' | 'appendQrResponse'>
{
  constructor(private readonly db: PrismaClient) {}

  async appendSignal(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    signal: TertiaryAttendanceSignalWrite,
  ): Promise<{ signalId: string }> {
    return attendanceTransaction(this.db, async (tx) => {
      // The submitter is the assigned lecturer or the learner themself.
      const visible = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT s.id FROM public.course_sessions s
        WHERE s.tenant_id = ${scope.tenantId}::uuid
          AND s.organization_id = ${scope.organizationId}::uuid
          AND s.id = ${sessionId}::uuid
          AND (EXISTS (SELECT 1 FROM public.tertiary_lecturer_assignments a
              JOIN public.staff st ON st.tenant_id = ${scope.tenantId}::uuid
                AND st.organization_id = ${scope.organizationId}::uuid
                AND st.id = a.staff_id AND st.deleted_at IS NULL
              WHERE a.tenant_id = ${scope.tenantId}::uuid
                AND a.organization_id = ${scope.organizationId}::uuid
                AND a.id = s.staff_assignment_id AND a.ended_at IS NULL
                AND st.user_id = ${signal.submittedBy}::uuid)
            OR EXISTS (SELECT 1 FROM public.students l
              WHERE l.tenant_id = ${scope.tenantId}::uuid
                AND l.organization_id = ${scope.organizationId}::uuid
                AND l.profile_id = ${signal.submittedBy}::uuid
                AND l.deleted_at IS NULL AND l.id::text = ${signal.learnerId}))
        FOR UPDATE OF s`);
      if (visible.length !== 1) notFound();
      const session = await tx.course_sessions.findFirst({
        where: { ...scopeWhere(scope), id: sessionId },
      });
      if (!session) notFound();
      const op = {
        operation: 'signal.append',
        resourceId: sessionId,
        actorId: signal.submittedBy,
        intentId: signal.intentId,
        idempotencyKey: signal.idempotencyKey,
        content: signal,
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') conflict();
      if (prior.status === 'replay')
        return { signalId: receiptId(prior.result) };
      const captureTime = buildCaptureTime({
        capturedAtIso: signal.claimedCapturedAtIso,
        receivedAtIso: new Date().toISOString(),
        timezone: session.timezone,
        calendarVersion: session.calendar_version,
        source: signal.method,
      });
      if (!captureTime) conflict();
      const row = await tx.attendance_capture_signals.create({
        data: {
          ...scopeWhere(scope),
          session_id: sessionId,
          intent_id: signal.intentId,
          method: signal.method,
          learner_id: signal.learnerId,
          outcome: signal.outcome,
          submitted_by: signal.submittedBy,
          risk_flags: [...signal.riskFlags],
          source_id: signal.sourceId,
          ...captureTimeColumns(captureTime),
        },
      });
      await auditTertiary(
        tx,
        { ...scope, userId: signal.submittedBy },
        'tertiary_attendance.signal.retained',
        'attendance_capture_signals',
        row.id,
        { signal_id: row.id },
      );
      await writeReceipt(tx, scope, op, { resultId: row.id });
      return { signalId: row.id };
    });
  }

  async qrIssueContext(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    issuerId: string,
  ): Promise<QrIssueContext | null> {
    const session = await this.db.course_sessions.findFirst({
      where: { ...scopeWhere(scope), id: sessionId },
    });
    if (!session) return null;
    const version = await this.db.course_session_versions.findFirst({
      where: {
        ...scopeWhere(scope),
        session_id: sessionId,
        version: session.lifecycle_version,
      },
    });
    const policy = await pinnedPolicy(
      this.db,
      scope,
      sessionId,
      'attendance_qr',
    );
    return {
      offeringId: session.offering_id,
      issuerAssigned: await isAssignedLecturer(
        this.db,
        scope,
        sessionId,
        issuerId,
      ),
      sessionActive:
        version?.state === 'published' && session.ends_at > new Date(),
      challengeTtlSeconds: policy ? qrLifetimeSeconds(policy.body) : null,
    };
  }

  async appendQrResponse(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    write: QrResponseWrite,
  ): Promise<{ signalId: string; receivedAtIso: string }> {
    return attendanceTransaction(this.db, async (tx) => {
      // The session lock serialises one-use checks for every response to it.
      await lockSession(tx, scope, sessionId);
      const op = {
        operation: 'qr.respond',
        resourceId: sessionId,
        actorId: write.learnerId,
        intentId: write.intentId,
        idempotencyKey: write.idempotencyKey,
        content: {
          challengeId: write.challengeId,
          responseNonce: write.responseNonce,
        },
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') conflict();
      if (prior.status === 'replay')
        return {
          signalId: receiptId(prior.result),
          receivedAtIso: receiptReceivedAtIso(prior.result),
        };
      if (write.outcome === 'accepted_as_evidence')
        await assertUnused(tx, scope, sessionId, write);
      const learner = await tx.students.findFirst({
        where: { ...scopeWhere(scope), profile_id: write.learnerId },
      });
      const receivedAt = new Date();
      const row = await tx.attendance_capture_signals.create({
        data: {
          ...scopeWhere(scope),
          session_id: sessionId,
          intent_id: write.intentId,
          method: 'qr',
          // A refused outsider has no learner record: the principal is kept.
          learner_id: learner?.id ?? write.learnerId,
          outcome: write.outcome,
          received_at: receivedAt,
          submitted_by: write.learnerId,
          challenge_id: write.challengeId,
          response_nonce: write.responseNonce,
          risk_flags: [...write.riskFlags],
          correction_preserved: write.correctionPreserved,
          claimed_captured_at: write.claimedCapturedAtIso,
          refusal_reason: write.reason,
        },
      });
      const result = {
        signalId: row.id,
        receivedAtIso: receivedAt.toISOString(),
      };
      await auditTertiary(
        tx,
        { ...scope, userId: write.learnerId },
        'tertiary_attendance.qr.responded',
        'attendance_capture_signals',
        row.id,
        { signal_id: row.id },
      );
      await writeReceipt(tx, scope, op, {
        resultId: row.id,
        resultReceivedAt: receivedAt,
      });
      return result;
    });
  }
}

/** One accepted answer per learner and nonce for one challenge. */
async function assertUnused(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  sessionId: string,
  write: QrResponseWrite,
): Promise<void> {
  const used = await tx.attendance_capture_signals.findFirst({
    where: {
      ...scopeWhere(scope),
      session_id: sessionId,
      method: 'qr',
      outcome: 'accepted_as_evidence',
      challenge_id: write.challengeId,
      OR: [
        { response_nonce: write.responseNonce },
        { submitted_by: write.learnerId },
      ],
    },
  });
  if (used) conflict();
}
