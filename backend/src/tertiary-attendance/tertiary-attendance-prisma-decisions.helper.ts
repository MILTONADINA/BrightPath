import { ConflictException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import { IDEMPOTENCY_REUSE_CODE } from './tertiary-attendance-batch.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  CaptureCorrectionWrite,
  CaptureRecordRow,
  CaptureRecordWrite,
  CaptureSessionFacts,
  CaptureWriteOutcome,
  TertiaryAttendanceCaptureStoreExtension,
} from './tertiary-attendance-capture-flow.helper';
import {
  evaluateRemark,
  type CaptureTimeRecord,
} from './tertiary-attendance-capture-time.helper';
import {
  DECISION_STATES,
  type AggregateState,
  type DecisionState,
} from './tertiary-attendance-signal-decision.helper';
import type {
  TertiaryAttendanceDecisionProvenance,
  TertiaryAttendanceRemarkWrite,
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  attendanceTransaction,
  findReceipt,
  isAssignedLecturer,
  lockSession,
  pinnedPolicy,
  receiptNumber,
  receiptText,
  rosterMembers,
  writeReceipt,
  type AttendanceTx,
  type LockedSession,
} from './tertiary-attendance-prisma-access.helper';
import { remarkApprovalBody } from './tertiary-attendance-prisma-bodies.helper';
import {
  conflict,
  json,
  notFound,
} from './tertiary-attendance-prisma-values.helper';
import {
  TERTIARY_HISTORY_VERSION_CEILING,
  TERTIARY_SESSION_ROW_CEILING,
  wholeOrRefuse,
} from './tertiary-attendance-ceiling.helper';

const ACTIVE_STATES: readonly string[] = [
  'published',
  'completed',
  'corrected',
];

function decision(value: string): DecisionState {
  const found = DECISION_STATES.find((s) => s === value);
  if (!found) conflict();
  return found;
}

export function captureTime(value: Prisma.JsonValue): CaptureTimeRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) conflict();
  const capture = value.captureProvenance;
  const {
    capturedAtUtc,
    receivedAtUtc,
    localDate,
    localTime,
    timezone,
    calendarVersion,
  } = value;
  if (
    typeof capturedAtUtc !== 'string' ||
    typeof receivedAtUtc !== 'string' ||
    typeof localDate !== 'string' ||
    typeof localTime !== 'string' ||
    typeof timezone !== 'string' ||
    typeof calendarVersion !== 'string' ||
    !capture ||
    typeof capture !== 'object' ||
    Array.isArray(capture) ||
    typeof capture.source !== 'string'
  )
    conflict();
  return {
    capturedAtUtc,
    receivedAtUtc,
    localDate,
    localTime,
    timezone,
    calendarVersion,
    captureProvenance: { source: capture.source, authoritative: false },
    receiptProvenance: { authoritative: true },
  };
}

/** Effective decision per learner: the sealed record then its corrections. */
async function effective(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  sessionId: string,
): Promise<{ decisions: Record<string, DecisionState>; intents: string[] }> {
  const records = wholeOrRefuse(
    await tx.course_attendance.findMany({
      where: { ...scopeWhere(scope), session_id: sessionId },
      orderBy: { id: 'asc' },
      take: TERTIARY_SESSION_ROW_CEILING + 1,
    }),
    TERTIARY_SESSION_ROW_CEILING,
  );
  const corrections = wholeOrRefuse(
    await tx.course_attendance_corrections.findMany({
      where: {
        ...scopeWhere(scope),
        record_id: { in: records.map((r) => r.id) },
      },
      orderBy: [{ version: 'asc' }, { id: 'asc' }],
      take: TERTIARY_SESSION_ROW_CEILING + 1,
    }),
    TERTIARY_SESSION_ROW_CEILING,
  );
  const decisions: Record<string, DecisionState> = {};
  const intents: string[] = [];
  for (const row of records) {
    decisions[row.learner_id] = decision(row.state);
    intents.push(row.intent_id);
    for (const c of corrections.filter((x) => x.record_id === row.id)) {
      decisions[row.learner_id] = decision(c.state);
      intents.push(c.intent_id);
    }
  }
  return { decisions, intents };
}

/** Advance the aggregate base; a raced writer loses. */
async function advanceBase(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  session: LockedSession,
): Promise<void> {
  const moved = await tx.course_sessions.updateMany({
    where: {
      ...scopeWhere(scope),
      id: session.id,
      base_version: session.base_version,
    },
    data: { base_version: session.base_version + 1 },
  });
  if (moved.count !== 1) conflict();
}

/** Insert one sealed decision under the session lock. */
async function insertDecision(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  session: LockedSession,
  input: {
    learnerId: string;
    state: DecisionState;
    intentId: string;
    actorId: string;
    captureTime: CaptureTimeRecord;
  },
) {
  if (session.policy_version < 1)
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      'Attendance is not available until the institution publishes its attendance policy',
      { reason: 'policy_missing' },
    );
  if (!(await isAssignedLecturer(tx, scope, session.id, input.actorId)))
    notFound();
  const members = await rosterMembers(tx, scope, session.id);
  if (!members.some((m) => m.learner_id === input.learnerId))
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
      'The learner is not on the current roster',
    );
  const sealed = await tx.course_attendance.findFirst({
    where: {
      ...scopeWhere(scope),
      session_id: session.id,
      OR: [{ learner_id: input.learnerId }, { intent_id: input.intentId }],
    },
  });
  if (sealed) conflict();
  const row = await tx.course_attendance.create({
    data: {
      ...scopeWhere(scope),
      session_id: session.id,
      learner_id: input.learnerId,
      state: input.state,
      roster_version: session.roster_version,
      policy_version: session.policy_version,
      base_version: session.base_version + 1,
      intent_id: input.intentId,
      decided_by: input.actorId,
      capture_time: json(input.captureTime),
      received_at: new Date(input.captureTime.receivedAtUtc),
    },
  });
  await advanceBase(tx, scope, session);
  return row;
}

async function recordRow(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  recordId: string,
  actorId: string,
): Promise<CaptureRecordRow | null> {
  const record = await tx.course_attendance.findFirst({
    where: { ...scopeWhere(scope), id: recordId },
  });
  if (!record) return null;
  const correction = await tx.course_attendance_corrections.findFirst({
    where: { ...scopeWhere(scope), record_id: recordId },
    orderBy: { version: 'desc' },
  });
  const remarks = wholeOrRefuse(
    await tx.attendance_remarks.findMany({
      where: { ...scopeWhere(scope), record_id: recordId },
      orderBy: { version: 'desc' },
      take: TERTIARY_HISTORY_VERSION_CEILING + 1,
    }),
    TERTIARY_HISTORY_VERSION_CEILING,
  );
  const remark = remarks.at(0);
  const session = await tx.course_sessions.findFirst({
    where: { ...scopeWhere(scope), id: record.session_id },
  });
  if (!session) return null;
  const assigned = await isAssignedLecturer(
    tx,
    scope,
    record.session_id,
    actorId,
  );
  const time = captureTime((correction ?? record).capture_time);
  return {
    recordId: record.id,
    sessionId: record.session_id,
    learnerId: record.learner_id,
    state: decision((correction ?? record).state),
    version: correction?.version ?? 1,
    aggregateBaseVersion: session.base_version,
    rosterVersion: record.roster_version,
    policyVersion: record.policy_version,
    intentId: (correction ?? record).intent_id,
    decidedBy: correction?.corrected_by ?? record.decided_by,
    supersedesVersion: correction?.prior_version ?? null,
    correctionReason: correction?.reason ?? null,
    timezone: time.timezone,
    calendarVersion: time.calendarVersion,
    captureTime: time,
    remark: remark
      ? {
          purpose: remark.purpose,
          audience: remark.audience,
          text: remark.text,
          version: remark.version,
          retentionDays: remark.retention_days,
          authorId: remark.author_id,
        }
      : null,
    remarkIntentIds: remarks.flatMap((r) => r.intent_id ?? []),
    actorMayCorrect: assigned,
    actorMayWriteRemark: assigned,
  };
}

/** Deliberate decisions, reasoned corrections and remarks. All append-only. */
export class PrismaTertiaryAttendanceDecisions
  implements
    Pick<TertiaryAttendanceStore, 'commitRecordAggregate' | 'writeRemark'>,
    TertiaryAttendanceCaptureStoreExtension
{
  constructor(private readonly db: PrismaClient) {}

  async commitRecordAggregate(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    next: AggregateState,
    intentId: string,
    provenance: TertiaryAttendanceDecisionProvenance,
  ): Promise<AggregateState> {
    return attendanceTransaction(this.db, async (tx) => {
      const session = await lockSession(tx, scope, sessionId);
      const current = await effective(tx, scope, sessionId);
      const added = Object.keys(next.decisions).filter(
        (id) => current.decisions[id] === undefined,
      );
      if (current.intents.includes(intentId)) {
        // Exact replay: nothing new is asked and nothing stored changes.
        const row = await tx.course_attendance.findFirst({
          where: {
            ...scopeWhere(scope),
            session_id: sessionId,
            intent_id: intentId,
          },
        });
        if (
          !row ||
          row.decided_by !== provenance.actorId ||
          next.decisions[row.learner_id] !== row.state ||
          added.length > 0
        )
          conflict();
      } else {
        if (
          next.sessionId !== sessionId ||
          next.baseVersion !== session.base_version + 1 ||
          next.rosterVersion !== session.roster_version ||
          next.policyVersion !== session.policy_version ||
          added.length !== 1 ||
          !next.committedIntentIds.includes(intentId) ||
          Object.entries(current.decisions).some(
            ([id, state]) => next.decisions[id] !== state,
          )
        )
          conflict();
        const row = await insertDecision(tx, scope, session, {
          learnerId: added[0],
          state: next.decisions[added[0]],
          intentId,
          actorId: provenance.actorId,
          captureTime: provenance.captureTime,
        });
        await auditTertiary(
          tx,
          { ...scope, userId: provenance.actorId },
          'tertiary_attendance.record.committed',
          'course_attendance',
          row.id,
          { record_id: row.id, session_id: sessionId },
        );
      }
      const stored = await effective(tx, scope, sessionId);
      return {
        sessionId,
        rosterVersion: session.roster_version,
        policyVersion: session.policy_version,
        baseVersion: next.baseVersion,
        decisions: stored.decisions,
        committedIntentIds: stored.intents,
      };
    });
  }

  async captureSessionFacts(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
    learnerId: string,
  ): Promise<CaptureSessionFacts | null> {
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
    const members = await rosterMembers(this.db, scope, sessionId);
    return {
      sessionId,
      timezone: session.timezone,
      calendarVersion: session.calendar_version,
      learnerOnRoster: members.some((m) => m.learner_id === learnerId),
      actorMayCapture:
        ACTIVE_STATES.includes(version?.state ?? '') &&
        (await isAssignedLecturer(this.db, scope, sessionId, actorId)),
    };
  }

  async commitCaptureRecord(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    write: CaptureRecordWrite,
  ): Promise<CaptureWriteOutcome<CaptureRecordRow>> {
    return attendanceTransaction(this.db, async (tx) => {
      const session = await lockSession(tx, scope, sessionId);
      const op = {
        operation: 'record.commit',
        resourceId: sessionId,
        actorId: write.decidedBy,
        intentId: write.intentId,
        idempotencyKey: write.idempotencyKey,
        content: {
          learnerId: write.learnerId,
          state: write.state,
          rosterVersion: write.rosterVersion,
          policyVersion: write.policyVersion,
        },
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') return { status: 'intent_conflict' };
      let recordId: string;
      if (prior.status === 'replay') {
        recordId = receiptText(prior.result, 'recordId');
      } else {
        if (
          !ACTIVE_STATES.includes(session.state ?? '') ||
          write.expectedBaseVersion !== session.base_version ||
          write.rosterVersion !== session.roster_version ||
          write.policyVersion !== session.policy_version
        )
          return { status: 'version_conflict' };
        const row = await insertDecision(tx, scope, session, {
          learnerId: write.learnerId,
          state: write.state,
          intentId: write.intentId,
          actorId: write.decidedBy,
          captureTime: write.captureTime,
        });
        recordId = row.id;
        await auditTertiary(
          tx,
          { ...scope, userId: write.decidedBy },
          write.audit.action,
          write.audit.resourceType,
          recordId,
          { record_id: recordId, session_id: sessionId },
        );
        await writeReceipt(tx, scope, op, { recordId });
      }
      const row = await recordRow(tx, scope, recordId, write.decidedBy);
      if (!row) notFound();
      return { status: 'committed', row };
    });
  }

  captureRecord(
    scope: TertiaryAttendanceScope,
    recordId: string,
    actorId: string,
  ): Promise<CaptureRecordRow | null> {
    return attendanceTransaction(this.db, (tx) =>
      recordRow(tx, scope, recordId, actorId),
    );
  }

  async appendCaptureCorrection(
    scope: TertiaryAttendanceScope,
    recordId: string,
    write: CaptureCorrectionWrite,
  ): Promise<CaptureWriteOutcome<CaptureRecordRow>> {
    if (!write.reason.trim()) conflict();
    return attendanceTransaction(this.db, async (tx) => {
      const record = await tx.course_attendance.findFirst({
        where: { ...scopeWhere(scope), id: recordId },
      });
      if (!record) notFound();
      const session = await lockSession(tx, scope, record.session_id);
      if (!(await isAssignedLecturer(tx, scope, session.id, write.correctedBy)))
        notFound();
      const op = {
        operation: 'record.correct',
        keyed: true,
        resourceId: recordId,
        actorId: write.correctedBy,
        intentId: write.intentId,
        idempotencyKey: write.idempotencyKey,
        content: {
          state: write.state,
          reason: write.reason,
          expectedVersion: write.expectedVersion,
        },
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') return { status: 'intent_conflict' };
      if (prior.status === 'none') {
        const head = await tx.course_attendance_corrections.findFirst({
          where: { ...scopeWhere(scope), record_id: recordId },
          orderBy: { version: 'desc' },
        });
        const version = head?.version ?? 1;
        if (version !== write.expectedVersion)
          return { status: 'version_conflict' };
        await tx.course_attendance_corrections.create({
          data: {
            ...scopeWhere(scope),
            record_id: recordId,
            version: version + 1,
            prior_version: version,
            state: write.state,
            reason: write.reason,
            intent_id: write.intentId,
            corrected_by: write.correctedBy,
            capture_time: json(write.captureTime),
            received_at: new Date(write.captureTime.receivedAtUtc),
          },
        });
        await advanceBase(tx, scope, session);
        await auditTertiary(
          tx,
          { ...scope, userId: write.correctedBy },
          write.audit.action,
          write.audit.resourceType,
          recordId,
          { record_id: recordId, version: version + 1 },
        );
        await writeReceipt(tx, scope, op, { recordId });
      }
      const row = await recordRow(tx, scope, recordId, write.correctedBy);
      if (!row) notFound();
      return { status: 'committed', row };
    });
  }

  async writeRemark(
    scope: TertiaryAttendanceScope,
    recordId: string,
    remark: TertiaryAttendanceRemarkWrite,
  ): Promise<{ version: number }> {
    return attendanceTransaction(this.db, async (tx) => {
      const record = await tx.course_attendance.findFirst({
        where: { ...scopeWhere(scope), id: recordId },
      });
      if (!record) notFound();
      await lockSession(tx, scope, record.session_id);
      if (
        !(await isAssignedLecturer(
          tx,
          scope,
          record.session_id,
          remark.authorId,
        ))
      )
        notFound();
      const { intentId, correctionReason } = remark;
      if (remark.priorVersion !== null && !correctionReason?.trim()) conflict();
      const op = {
        operation: 'remark.write',
        resourceId: recordId,
        actorId: remark.authorId,
        intentId,
        idempotencyKey: intentId,
        keyed: true,
        content: {
          purpose: remark.purpose,
          audience: remark.audience,
          text: remark.text,
          priorVersion: remark.priorVersion,
          correctionReason,
        },
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different')
        throw new ConflictException({
          code: IDEMPOTENCY_REUSE_CODE,
          message:
            'This intent id is already bound to different remark content.',
        });
      if (prior.status === 'replay')
        return { version: receiptNumber(prior.result, 'version') };
      const policy = await pinnedPolicy(
        tx,
        scope,
        record.session_id,
        'attendance_remark',
      );
      const verdict = evaluateRemark(
        policy ? remarkApprovalBody(policy.body) : null,
        remark,
      );
      if (!verdict.allowed || verdict.retentionDays === null)
        throw new DomainException(
          ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
          'The remark is not approved for this purpose and audience',
          { reason: verdict.reason },
        );
      const head = await tx.attendance_remarks.findFirst({
        where: { ...scopeWhere(scope), record_id: recordId },
        orderBy: { version: 'desc' },
      });
      if ((head?.version ?? null) !== remark.priorVersion) conflict();
      const row = await tx.attendance_remarks.create({
        data: {
          ...scopeWhere(scope),
          record_id: recordId,
          version: verdict.version,
          purpose: remark.purpose,
          audience: remark.audience,
          retention_days: verdict.retentionDays,
          author_id: remark.authorId,
          text: remark.text,
          intent_id: intentId,
          correction_reason: correctionReason,
        },
      });
      await auditTertiary(
        tx,
        { ...scope, userId: remark.authorId },
        'tertiary_attendance.remark.written',
        'attendance_remarks',
        row.id,
        { record_id: recordId, version: row.version },
      );
      await writeReceipt(tx, scope, op, { version: row.version });
      return { version: row.version };
    });
  }
}
