import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  conflict,
  notFound,
  same,
} from './tertiary-attendance-prisma-values.helper';
import {
  AttendanceNamedApprovers,
  ATTENDANCE_POLICY_FAMILIES,
  type AttendancePolicyPublication,
  policyUnavailable,
  transitionPolicy,
} from './tertiary-attendance-policy.helper';
export { RefusingAttendanceApprovers } from './tertiary-attendance-policy.helper';

/** Internal unbound lifecycle. This does not add a policy endpoint or issuer. */
export class PrismaTertiaryAttendancePolicies {
  constructor(
    private readonly db: PrismaClient,
    private readonly approvers: AttendanceNamedApprovers,
  ) {}

  async publish(
    scope: TertiaryAttendanceScope,
    input: AttendancePolicyPublication,
  ) {
    const prompt = {
      family: input.family,
      organizationId: scope.organizationId,
    };
    if (input.actorId === input.subjectId)
      policyUnavailable('Self approval is not permitted', {
        action: 'ask_another_approver',
        ...prompt,
      });
    if (
      !(await this.approvers.isNamedApprover(
        scope.organizationId,
        input.family,
        input.actorId,
      ))
    )
      policyUnavailable('Invite and name an approver for this policy family', {
        action: 'invite_and_name_approver',
        ...prompt,
      });
    if (
      !ATTENDANCE_POLICY_FAMILIES.includes(input.family) ||
      !Number.isSafeInteger(input.version) ||
      input.version < 1 ||
      input.version !== (input.expectedPriorVersion ?? 0) + 1 ||
      !input.actorId.trim() ||
      !input.subjectId.trim() ||
      !input.reason.trim() ||
      !input.intentId.trim() ||
      !input.evidence.provenance.trim() ||
      !Number.isFinite(Date.parse(input.effectiveFromIso)) ||
      (input.effectiveToIso !== null &&
        (!Number.isFinite(Date.parse(input.effectiveToIso)) ||
          Date.parse(input.effectiveToIso) <=
            Date.parse(input.effectiveFromIso))) ||
      (input.family === 'attendance_session' && !transitionPolicy(input.body))
    )
      conflict();
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
        // Again under the school grant lock: a revocation may have committed.
        if (
          !(await this.approvers.isNamedApprover(
            scope.organizationId,
            input.family,
            input.actorId,
            tx,
          ))
        )
          policyUnavailable(
            'Invite and name an approver for this policy family',
            { action: 'invite_and_name_approver', ...prompt },
          );
        const schools = await tx.$queryRaw<
          { organization_id: string }[]
        >(Prisma.sql`
        SELECT organization_id FROM public.schools
        WHERE tenant_id = ${scope.tenantId}::uuid AND organization_id = ${scope.organizationId}::uuid FOR UPDATE`);
        if (schools.length !== 1) notFound();
        const where = scopeWhere(scope);
        const metadata = {
          ...where,
          family: input.family,
          version: input.version,
          actor_id: input.actorId,
          subject_id: input.subjectId,
          reason: input.reason,
          effective_from: new Date(input.effectiveFromIso),
          effective_to:
            input.effectiveToIso === null
              ? null
              : new Date(input.effectiveToIso),
          evidence_provenance: input.evidence.provenance,
          intent_id: input.intentId,
        };
        const replay = await tx.attendance_policy_publications.findFirst({
          where: { ...where, intent_id: input.intentId },
        });
        if (replay) {
          const row = await tx.tertiary_policy_versions.findFirst({
            where: { ...where, id: replay.policy_id },
          });
          if (
            !row ||
            replay.effective_from.getTime() !==
              metadata.effective_from.getTime() ||
            (replay.effective_to?.getTime() ?? null) !==
              (metadata.effective_to?.getTime() ?? null) ||
            !same(replay, {
              ...metadata,
              policy_id: replay.policy_id,
              created_at: replay.created_at,
            }) ||
            !same(row.body, input.body)
          )
            conflict();
          // Do not expose mutable publication status as the replayed response.
          return { id: replay.policy_id, version_no: replay.version };
        }
        const current = await tx.tertiary_policy_versions.findFirst({
          where: { ...where, policy_kind: input.family, status: 'published' },
        });
        if ((current?.version_no ?? null) !== input.expectedPriorVersion)
          conflict();
        if (current) {
          const changed = await tx.tertiary_policy_versions.updateMany({
            where: {
              ...where,
              id: current.id,
              status: 'published',
              version_no: input.expectedPriorVersion ?? 0,
            },
            data: { status: 'superseded' },
          });
          if (changed.count !== 1) conflict();
        }
        const row = await tx.tertiary_policy_versions.create({
          data: {
            ...where,
            policy_kind: input.family,
            version_no: input.version,
            status: 'published',
            body: input.body,
            published_by: input.actorId,
            intent_id: input.intentId,
          },
        });
        await tx.attendance_policy_publications.create({
          data: { ...metadata, policy_id: row.id },
        });
        await auditTertiary(
          tx,
          { ...scope, userId: input.actorId },
          'tertiary_attendance.policy.published',
          'tertiary_policy_versions',
          row.id,
          { policy_id: row.id, version: row.version_no },
        );
        return { id: row.id, version_no: row.version_no };
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  async sessionTransitionPolicy(
    scope: TertiaryAttendanceScope,
    sessionId: string,
  ) {
    const pin = await this.db.course_session_policy_pins.findFirst({
      where: {
        ...scopeWhere(scope),
        session_id: sessionId,
        family: 'attendance_session',
      },
    });
    if (!pin) return null;
    // A4: lookup exact identity, not today's current policy. Supersession does not re-evaluate.
    const row = await this.db.tertiary_policy_versions.findFirst({
      where: {
        ...scopeWhere(scope),
        id: pin.policy_id,
        version_no: pin.policy_version,
        policy_kind: pin.family,
      },
    });
    return row ? transitionPolicy(row.body) : null;
  }
}
