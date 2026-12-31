import { Prisma } from '@prisma/client';
import type {
  TertiaryAttendancePage,
  TertiaryAttendanceRosterSource,
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  holdsStaffAssignments,
  isAssignedLecturer,
  pinnedPolicy,
  rosterMembers,
} from './tertiary-attendance-prisma-access.helper';
import {
  remarkApprovalBody,
  unitPolicy,
} from './tertiary-attendance-prisma-bodies.helper';
import type { NfcCard, NfcContext } from './tertiary-attendance-nfc.helper';
import type { QrLearnerContext } from './tertiary-attendance-qr.helper';
import {
  TERTIARY_NFC_SESSION_BATCH_CEILING,
  TERTIARY_SESSION_ROW_CEILING,
  wholeOrRefuse,
} from './tertiary-attendance-ceiling.helper';

function profiles(members: readonly { profile_id: string | null }[]) {
  return members.flatMap((m) => (m.profile_id ? [m.profile_id] : []));
}

/** Read projections that depend on the roster snapshot and pinned policies. */ import { usedChallenges } from './tertiary-attendance-prisma-nfc-taps.helper';

export class PrismaTertiaryAttendanceRoster implements Pick<
  TertiaryAttendanceStore,
  | 'sessionRoster'
  | 'qrLearnerContext'
  | 'nfcContext'
  | 'remarkApproval'
  | 'isAssignedLecturer'
  | 'holdsStaffAssignments'
> {
  constructor(private readonly db: Prisma.TransactionClient) {}

  isAssignedLecturer(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
  ) {
    return isAssignedLecturer(this.db, scope, sessionId, actorId);
  }

  holdsStaffAssignments(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    staffAssignmentIds: readonly string[],
    actorId: string,
  ) {
    return holdsStaffAssignments(
      this.db,
      scope,
      offeringId,
      staffAssignmentIds,
      actorId,
    );
  }

  async sessionRoster(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    actorId: string,
    page: TertiaryAttendancePage,
  ): Promise<TertiaryAttendanceRosterSource | null> {
    const session = await this.db.course_sessions.findFirst({
      where: { ...scopeWhere(scope), id: sessionId },
    });
    if (
      !session ||
      !(await isAssignedLecturer(this.db, scope, sessionId, actorId))
    )
      return null;
    const limit = Math.min(Math.max(1, Math.trunc(page.limit)), 100);
    const members = (await rosterMembers(this.db, scope, sessionId)).filter(
      (m) => !page.after || m.learner_id > page.after,
    );
    const shown = members.slice(0, limit);
    // The denominator needs every scheduled item, so this is not a paged list.
    const scheduled = await this.db.$queryRaw<
      { id: string; kind: string }[]
    >(Prisma.sql`
      SELECT s.id, s.session_kind AS kind FROM public.course_sessions s
      JOIN public.course_session_versions v ON v.tenant_id = ${scope.tenantId}::uuid
        AND v.organization_id = ${scope.organizationId}::uuid AND v.session_id = s.id
        AND v.version = s.lifecycle_version
        AND v.state IN ('published', 'completed', 'corrected')
      WHERE s.tenant_id = ${scope.tenantId}::uuid
        AND s.organization_id = ${scope.organizationId}::uuid
        AND s.offering_id = ${session.offering_id}::uuid
        AND s.period_id = ${session.period_id}::uuid
      ORDER BY s.id`);
    const policy = await pinnedPolicy(
      this.db,
      scope,
      sessionId,
      'attendance_unit',
    );
    return {
      sessionId,
      sessionKind: session.session_kind,
      rosterVersion: session.roster_version,
      policy: policy
        ? unitPolicy(policy.policyId, policy.version, policy.body)
        : null,
      scheduled,
      registrations: shown.map((m) => ({
        learnerId: m.learner_id,
        unitKey: m.unit_key,
        registeredKinds: m.registered_kinds,
        exemptItemIds: m.exempt_item_ids,
        accommodatedItemIds: m.accommodated_item_ids,
      })),
      nextCursor:
        members.length > limit ? shown[shown.length - 1].learner_id : null,
    };
  }

  /** Learner ids here are principal ids: the response is authenticated by one. */
  async qrLearnerContext(
    scope: TertiaryAttendanceScope,
    challengeId: string,
  ): Promise<QrLearnerContext | null> {
    const challenge = await this.db.attendance_qr_challenges.findFirst({
      where: { ...scopeWhere(scope), id: challengeId },
    });
    if (!challenge) return null;
    const sessionId = challenge.session_id;
    const members = await rosterMembers(this.db, scope, sessionId);
    const answered = wholeOrRefuse(
      await this.db.attendance_capture_signals.findMany({
        where: {
          ...scopeWhere(scope),
          session_id: sessionId,
          method: 'qr',
          challenge_id: challengeId,
        },
        take: TERTIARY_SESSION_ROW_CEILING + 1,
      }),
      TERTIARY_SESSION_ROW_CEILING,
    );
    const corrected = await this.db.$queryRaw<
      { profile_id: string }[]
    >(Prisma.sql`
      SELECT DISTINCT l.profile_id FROM public.course_attendance r
      JOIN public.course_attendance_corrections c ON c.tenant_id = ${scope.tenantId}::uuid
        AND c.organization_id = ${scope.organizationId}::uuid AND c.record_id = r.id
      JOIN public.students l ON l.tenant_id = ${scope.tenantId}::uuid
        AND l.organization_id = ${scope.organizationId}::uuid AND l.id = r.learner_id
      WHERE r.tenant_id = ${scope.tenantId}::uuid
        AND r.organization_id = ${scope.organizationId}::uuid
        AND r.session_id = ${sessionId}::uuid AND l.profile_id IS NOT NULL`);
    return {
      enrolledLearnerIds: profiles(members),
      usedNonces: answered.flatMap((s) =>
        s.response_nonce ? [s.response_nonce] : [],
      ),
      answeredLearnerIds: answered.flatMap((s) =>
        s.outcome === 'accepted_as_evidence' ? [s.submitted_by] : [],
      ),
      correctedLearnerIds: corrected.map((c) => c.profile_id),
      // No risk source is published. Unknown is not "clear", so review it.
      riskFlag: true,
    };
  }

  async nfcContext(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    cardUids?: readonly string[],
  ): Promise<NfcContext | null> {
    const session = await this.db.course_sessions.findFirst({
      where: { ...scopeWhere(scope), id: sessionId },
    });
    if (!session) return null;
    const members = await rosterMembers(this.db, scope, sessionId);
    // A batch names at most 100 cards; only those can change its verdict.
    const rows = wholeOrRefuse(
      await this.db.attendance_nfc_cards.findMany({
        where: {
          ...scopeWhere(scope),
          ...(cardUids ? { card_uid: { in: [...new Set(cardUids)] } } : {}),
        },
        take: TERTIARY_SESSION_ROW_CEILING + 1,
      }),
      TERTIARY_SESSION_ROW_CEILING,
    );
    const cards: Record<string, NfcCard> = {};
    for (const row of rows)
      cards[row.card_uid] = {
        cardUid: row.card_uid,
        principalId: row.principal_id,
        revoked: row.revoked,
        shared: row.shared,
      };
    const batches = wholeOrRefuse(
      await this.db.attendance_nfc_batches.findMany({
        where: { ...scopeWhere(scope), session_id: sessionId },
        take: TERTIARY_NFC_SESSION_BATCH_CEILING + 1,
      }),
      TERTIARY_NFC_SESSION_BATCH_CEILING,
    );
    return {
      cards,
      enrolledPrincipalIds: profiles(members),
      usedChallengeIds: await usedChallenges(
        this.db,
        scope,
        batches.map((b) => b.id),
      ),
    };
  }

  async remarkApproval(scope: TertiaryAttendanceScope, recordId: string) {
    const record = await this.db.course_attendance.findFirst({
      where: { ...scopeWhere(scope), id: recordId },
    });
    if (!record) return null;
    const policy = await pinnedPolicy(
      this.db,
      scope,
      record.session_id,
      'attendance_remark',
    );
    return policy ? remarkApprovalBody(policy.body) : null;
  }
}
