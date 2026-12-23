import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { PrismaService } from '../../prisma/prisma.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { PolicyApproverPort } from './policy-approver.port';
import { canonicalCommand, type PolicyCommand } from './policy-command.helper';
import {
  policyRefusal,
  policyValues,
  type PolicyFamily,
} from './policy-values.helper';
import { appendPolicyProjection } from './policy-projection.helper';
import {
  assertPolicyScope,
  policyTransitionPayload,
  writePolicyAudit,
} from './policy-lifecycle.helper';
import { requirePolicyProposer } from '../university-governance-roles';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: PolicyApproverPort,
  ) {}

  async transition(
    context: UniversityAuthorizationContext,
    command: PolicyCommand,
  ) {
    const request = canonicalCommand(command);
    assertPolicyScope(context, command.organizationId);
    if (command.transition === 'draft')
      requirePolicyProposer(context, command.organizationId);
    const write = this.prisma.$transaction(async (tx) => {
      // All families for one programme share its row lock, including simultaneous first publications.
      const programmes = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.programs WHERE tenant_id = ${context.tenantId}::uuid
          AND organization_id = ${command.organizationId}::uuid
          AND id = ${command.programmeId}::uuid FOR UPDATE`;
      if (!programmes.length)
        policyRefusal('RESEARCH.POLICY.NOT_FOUND', 'Programme not available');
      if (
        command.transition !== 'draft' &&
        !(await this.approvers.isNamedApprover(
          command.organizationId,
          command.family,
          context.userId,
          context.tenantId,
          tx,
        ))
      )
        policyRefusal(
          'RESEARCH.POLICY.APPROVER_REQUIRED',
          'An institution-named family approver is required',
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
          !isDeepStrictEqual(replay.request, request)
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
      const draft =
        command.draftId === null
          ? null
          : await tx.research_policy_events.findFirst({
              where: { ...scope, id: command.draftId, transition: 'draft' },
            });
      const payload = policyTransitionPayload(
        context.userId,
        command,
        head,
        draft,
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
          evidence: command.evidence.map((item) => ({ ...item })),
          payload,
          valid_from: command.validFrom,
          valid_to: command.validTo,
          intent_id: command.intentId,
          request,
        },
      });
      if (command.transition === 'publish')
        await appendPolicyProjection(tx, row, command.family, payload);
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
    return { ...row, values: policyValues(family, row.payload) };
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
    return { ...row, values: policyValues(family, row.payload) };
  }
}
