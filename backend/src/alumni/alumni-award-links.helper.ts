import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { projectAward } from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertSameIntent,
  auditConsentEvent,
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - award associations (FR-005, FR-006,
 * US-50.5). An association stores only the exact immutable award reference
 * and version; its label and period are projected from the academic
 * authority at read time. Two awards are two rows; neither overwrites a
 * graduation field. Without an authority adapter, linking is refused and a
 * read shows no label rather than a mutable copy.
 */

export interface LinkAwardInput {
  award_ref: string;
  award_version: number;
  programme_enrolment_ref?: string;
  intent_id: string;
}

export async function linkAward(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  input: LinkAwardInput,
) {
  const facts = await deps.ports.awardFacts(
    ctx.tenantId,
    input.award_ref,
    input.award_version,
  );
  const student = await deps.prisma.alumni.findFirst({
    where: {
      id: ctx.alumniId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: { student_id: true },
  });
  const projection = projectAward(facts, {
    award_ref: input.award_ref,
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
  });
  if (!projection || !student || facts?.student_id !== student.student_id) {
    throw new DomainException(
      ErrorCode.ALUMNI_AWARD_AUTHORITY_ONLY,
      'Only an immutable award issued by the academic authority can be linked',
    );
  }
  const row = await deps.prisma.$transaction(async (tx) => {
    const replay = await tx.alumni_award_links.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (
      assertSameIntent(replay as unknown as Record<string, unknown> | null, {
        alumni_id: ctx.alumniId,
        award_ref: input.award_ref,
        award_version: input.award_version,
      })
    ) {
      return replay!;
    }
    const created = await tx.alumni_award_links.create({
      data: {
        ...scopedWhere(ctx),
        award_ref: input.award_ref,
        award_version: input.award_version,
        programme_enrolment_ref: input.programme_enrolment_ref ?? null,
        actor_id: ctx.actorUserId,
        intent_id: input.intent_id,
      },
    });
    await auditConsentEvent(
      deps,
      ctx,
      'alumni.award.linked',
      created.id,
      { version: created.award_version },
      tx,
    );
    return created;
  });
  return { id: row.id, ...projection, award_version: row.award_version };
}

/** Each association projected from its own immutable issuance (bounded). */
export async function listAwardProjections(
  deps: Pick<AlumniConsentDeps, 'prisma' | 'ports'>,
  ctx: AlumniConsentCtx,
) {
  const links = await deps.prisma.alumni_award_links.findMany({
    where: scopedWhere(ctx),
    orderBy: { created_at: 'asc' },
    take: 50,
  });
  return Promise.all(
    links.map(async (link) => {
      const facts = await deps.ports.awardFacts(
        ctx.tenantId,
        link.award_ref,
        link.award_version,
      );
      return {
        id: link.id,
        award_ref: link.award_ref,
        award_version: link.award_version,
        // No authority answer means no label, never a stored copy.
        projection: projectAward(facts, link),
      };
    }),
  );
}
