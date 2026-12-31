import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { requireResearchApprover } from '../university-research-named-approver.helper';
import { canonicalCommand, type PolicyCommand } from './policy-command.helper';
import { policyRefusal, type PolicyFamily } from './policy-values.helper';
import { policyColumns, storedPolicyValues } from './policy-columns.helper';
import { appendPolicyProjection } from './policy-projection.helper';
import {
  assertPolicyScope,
  policyTransitionPayload,
  writePolicyAudit,
} from './policy-lifecycle.helper';
import {
  publicationInForce,
  recordedPublication,
} from './published-policy.helper';

/** P2028: the wait for the school lock outlived the transaction. */
function lockWaitRefused(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2028'
  )
    policyRefusal(
      'RESEARCH.POLICY.VERSION_CONFLICT',
      'Another decision was being recorded. Reload and try again.',
    );
  throw error;
}

/** A1-A4: reviewed append-only publication, no role inference or historical rewrite. */
@Injectable()
export class ExaminationPoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async transition(
    context: UniversityAuthorizationContext,
    command: PolicyCommand,
  ) {
    const digest = createHash('sha256')
      .update(JSON.stringify(canonicalCommand(command)))
      .digest('hex');
    assertPolicyScope(context, command.organizationId);
    const write = this.prisma.$transaction(async (tx) => {
      // All families for one programme share its row lock, including simultaneous first publications.
      const programmes = await tx.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM public.academic_programs p
          JOIN public.academic_departments d ON d.id = p.department_id AND d.tenant_id = p.tenant_id
          JOIN public.faculties f ON f.id = d.faculty_id AND f.tenant_id = d.tenant_id
         WHERE p.tenant_id = ${context.tenantId}::uuid
           AND f.organization_id = ${command.organizationId}::uuid
           AND p.id = ${command.programmeId}::uuid FOR UPDATE OF p`;
      if (!programmes.length)
        policyRefusal('RESEARCH.POLICY.NOT_FOUND', 'Programme not available');
      if (command.transition !== 'draft')
        await requireResearchApprover(
          this.prisma,
          {
            tenantId: context.tenantId,
            organizationId: command.organizationId,
            family: command.family,
            personId: context.userId,
          },
          tx,
        );
      const scope = {
        tenant_id: context.tenantId,
        organization_id: command.organizationId,
        programme_id: command.programmeId,
        family: command.family,
      };
      const replay = await tx.research_policy_events.findFirst({
        where: { ...scope, intent_id: command.intentId },
      });
      if (replay) {
        if (
          replay.actor_id !== context.userId ||
          replay.request_digest !== digest
        )
          policyRefusal(
            'RESEARCH.POLICY.INTENT_CONFLICT',
            'Intent already has different content',
          );
        return replay;
      }
      const latest = await tx.research_policy_events.findFirst({
        where: scope,
        orderBy: { revision: 'desc' },
      });
      const head = await tx.research_policy_events.findFirst({
        where: { ...scope, transition: { not: 'draft' } },
        orderBy: { revision: 'desc' },
      });
      // Under the programme lock only the latest event can be an open draft.
      const draft =
        latest?.transition === 'draft' && latest.id === command.draftId
          ? latest
          : null;
      const floor =
        head?.transition === 'publish' && command.validFrom < head.valid_from
          ? await tx.research_policy_events.findFirst({
              where: {
                ...scope,
                transition: 'withdraw',
                valid_from: { gt: new Date() },
              },
              orderBy: { valid_from: 'desc' },
            })
          : null;
      const values = policyTransitionPayload(
        context.userId,
        command,
        head,
        draft,
        floor?.valid_from,
      );
      const row = await tx.research_policy_events.create({
        data: {
          ...scope,
          revision: (latest?.revision ?? 0) + 1,
          transition: command.transition,
          previous_id: command.expectedHeadId,
          draft_id: command.draftId,
          actor_id: context.userId,
          reason: command.reason,
          evidence_references: command.evidence.map((item) => item.reference),
          evidence_provenances: command.evidence.map((item) => item.provenance),
          ...policyColumns(values),
          valid_from: command.validFrom,
          valid_to: command.validTo,
          intent_id: command.intentId,
          request_digest: digest,
        },
      });
      if (command.transition === 'publish')
        await appendPolicyProjection(tx, row, command.family, values);
      await writePolicyAudit(tx, row);
      return row;
    });
    return write.catch(lockWaitRefused);
  }

  /** For NEW evaluations only. Expired/withdrawn versions never fall back to an older policy. */
  async current(
    context: UniversityAuthorizationContext,
    organizationId: string,
    programmeId: string,
    family: PolicyFamily,
    now = new Date(),
  ) {
    assertPolicyScope(context, organizationId);
    const row = await publicationInForce(
      this.prisma,
      {
        tenantId: context.tenantId,
        organizationId,
        programId: programmeId,
      },
      family,
      now,
    );
    if (!row)
      policyRefusal(
        'RESEARCH.POLICY.NOT_AVAILABLE',
        'Not available until the institution publishes its policy',
      );
    return { ...row, values: storedPolicyValues(family, row) };
  }

  /** In-flight evaluations retain their exact immutable publication, even after withdrawal. */
  async bound(
    context: UniversityAuthorizationContext,
    organizationId: string,
    programmeId: string,
    family: PolicyFamily,
    publicationId: string,
  ) {
    assertPolicyScope(context, organizationId);
    const row = await recordedPublication(
      this.prisma,
      {
        tenantId: context.tenantId,
        organizationId,
        programId: programmeId,
      },
      family,
      publicationId,
    );
    if (!row)
      policyRefusal(
        'RESEARCH.POLICY.NOT_FOUND',
        'Published policy not available',
      );
    return { ...row, values: storedPolicyValues(family, row) };
  }
}
