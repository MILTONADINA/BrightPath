import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requestDigest } from '../auth/principal-capabilities.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  type FinanceGovernanceActor,
  type FinanceGovernanceFamily,
  type GovernanceDraft,
  type GovernancePublication,
  type GovernanceVersion,
  governanceConflict,
  invalidGovernance,
  validateGovernanceContent,
} from './finance-governance-contract.helper';
import {
  lockGovernanceSchool,
  requireGovernanceGrant,
  type FinanceGovernanceReader,
} from './finance-governance-store.helper';
import { publishGovernanceVersion } from './finance-governance-publish.helper';
import { listGovernanceDrafts } from './finance-governance-list.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Unregistered deliberately: A6 requires catalogue and contract owner handoff.
 * Pattern: fee-policy-publish.service.ts:110-165 (lock, independent immutable
 * publication, transactional audit). No provider SDK or credential intake.
 */
@Injectable()
export class FinanceGovernanceService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(
    actor: FinanceGovernanceActor,
    input: {
      family: FinanceGovernanceFamily;
      subject_ref: string;
      content: Prisma.JsonObject;
      intent_id: string;
    },
    now = new Date(),
  ): Promise<GovernanceDraft> {
    validateGovernanceContent(input.family, input.content);
    if (
      !input.subject_ref.trim() ||
      input.subject_ref.length > 500 ||
      ((input.family === 'FUND_POLICY' || input.family === 'PROVIDER_POLICY') &&
        input.subject_ref !== 'policy')
    )
      invalidGovernance();
    const digest = requestDigest(input);
    return this.prisma.$transaction(async (tx) => {
      await lockGovernanceSchool(tx, actor);
      await requireGovernanceGrant(tx, actor, input.family, 'draft', now);
      const replay = await tx.$queryRaw<
        (GovernanceDraft & { request_digest: string })[]
      >`
        SELECT * FROM public.finance_governance_drafts
        WHERE tenant_id = ${actor.tenantId}::uuid
          AND organization_id = ${actor.organizationId}::uuid
          AND created_by = ${actor.userId}::uuid
          AND intent_id = ${input.intent_id}::uuid`;
      if (replay[0]) {
        if (replay[0].request_digest !== digest) governanceConflict();
        return replay[0];
      }
      const id = randomUUID();
      const rows = await tx.$queryRaw<GovernanceDraft[]>`
        INSERT INTO public.finance_governance_drafts
          (id,tenant_id,organization_id,family,subject_ref,content,created_by,intent_id,request_digest)
        VALUES (${id}::uuid,${actor.tenantId}::uuid,${actor.organizationId}::uuid,
          ${input.family},${input.subject_ref},${JSON.stringify(input.content)}::jsonb,
          ${actor.userId}::uuid,${input.intent_id}::uuid,${digest}) RETURNING *`;
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: actor.tenantId,
          school_id: actor.organizationId,
          user_id: actor.userId,
          action: 'finance.governance.drafted',
          status: 'success',
          resource_type: 'finance_governance_draft',
          resource_id: id,
        },
      });
      return rows[0];
    });
  }

  async listDrafts(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    query: { limit?: number; after?: string },
    reader: FinanceGovernanceReader,
  ) {
    return listGovernanceDrafts(this.prisma, tenantId, scope, query, reader);
  }

  async publish(
    actor: FinanceGovernanceActor,
    input: GovernancePublication,
    now = new Date(),
  ): Promise<GovernanceVersion> {
    return this.prisma.$transaction((tx) =>
      publishGovernanceVersion(tx, actor, input, now),
    );
  }
}
