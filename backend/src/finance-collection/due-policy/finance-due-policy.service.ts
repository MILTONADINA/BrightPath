import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameIntent,
  semanticDigest,
} from '../finance-collection-intent.helper';
import {
  assertSchoolInScope,
  writeFinanceCollectionAudit,
} from '../fee-policy/finance-collection-audit.helper';
import {
  currentDuePolicy,
  evaluateObligation,
  toDuePolicyResponse,
} from './finance-due-policy-read.helper';
import type { FinanceDuePolicyRecordDto } from './finance-due-policy.dto';

function versionConflict() {
  return new DomainException(
    ErrorCode.FINANCE_DUE_POLICY_VERSION_CONFLICT,
    'The due policy changed; reload and retry',
  );
}

/**
 * FR-017 control: versioned due policies per school. Recording one never
 * creates a consequence by itself; the evaluator decides, and an absent or
 * incomplete policy yields none. A new version supersedes the current one by
 * compare-and-set; the audit fact commits with it.
 */
@Injectable()
export class FinanceDuePolicyService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceDuePolicyRecordDto,
  ) {
    assertSchoolInScope(scope, dto.organization_id);
    const decisions = {
      grace_days: dto.grace_days ?? null,
      notice_days: dto.notice_days ?? null,
      fairness_rule_ref: dto.fairness_rule_ref?.trim() ?? null,
      partial_value_rule_ref: dto.partial_value_rule_ref?.trim() ?? null,
      dispute_rule_ref: dto.dispute_rule_ref?.trim() ?? null,
      appeal_rule_ref: dto.appeal_rule_ref?.trim() ?? null,
      allowed_consequences: [...dto.allowed_consequences].sort(),
    };
    const digest = semanticDigest('finance.due_policy.record', {
      organization_id: dto.organization_id,
      expected_version: dto.expected_version?.toString() ?? null,
      grace_days: decisions.grace_days?.toString() ?? null,
      notice_days: decisions.notice_days?.toString() ?? null,
      fairness_rule_ref: decisions.fairness_rule_ref,
      partial_value_rule_ref: decisions.partial_value_rule_ref,
      dispute_rule_ref: decisions.dispute_rule_ref,
      appeal_rule_ref: decisions.appeal_rule_ref,
      allowed_consequences: decisions.allowed_consequences.join(','),
      approval_reference: dto.approval_reference.trim(),
    });
    return withNaturalKeyLock(
      this.prisma,
      'finance-due-policies',
      [tenantId, dto.organization_id],
      async (tx) => {
        const replay = await tx.finance_due_policies.findFirst({
          where: {
            tenant_id: tenantId,
            intent_id: dto.intent_id,
            organization_id: { in: scope.organizationIds },
          },
        });
        if (replay) {
          assertSameIntent(replay.semantic_digest, digest);
          return toDuePolicyResponse(replay);
        }
        const current = await currentDuePolicy(
          tx,
          tenantId,
          dto.organization_id,
        );
        if ((current?.version ?? null) !== (dto.expected_version ?? null)) {
          throw versionConflict();
        }
        const now = new Date();
        if (current) {
          const retired = await tx.finance_due_policies.updateMany({
            where: {
              id: current.id,
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              status: 'current',
              version: current.version,
            },
            data: {
              status: 'superseded',
              superseded_by: actorId,
              superseded_at: now,
              updated_at: now,
            },
          });
          if (retired.count !== 1) throw versionConflict();
        }
        const id = randomUUID();
        const row = await tx.finance_due_policies.create({
          data: {
            id,
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            policy_key: current?.policy_key ?? id,
            version: (current?.version ?? 0) + 1,
            status: 'current',
            supersedes_id: current?.id ?? null,
            ...decisions,
            approval_reference: dto.approval_reference.trim(),
            intent_id: dto.intent_id,
            semantic_digest: digest,
            created_by: actorId,
          },
        });
        await writeFinanceCollectionAudit(
          tx,
          {
            tenantId,
            actorId,
            resourceType: 'FinanceDuePolicy',
            resourceId: row.id,
            action: 'finance.due_policy.recorded',
          },
          {
            organizationId: dto.organization_id,
            operation: 'finance.due_policy.record',
            intentId: dto.intent_id,
          },
        );
        return toDuePolicyResponse(row);
      },
    );
  }

  async current(
    tenantId: string,
    scope: ActorOrganizationScope,
    organizationId: string,
  ) {
    assertSchoolInScope(scope, organizationId);
    const row = await currentDuePolicy(this.prisma, tenantId, organizationId);
    return { policy: row ? toDuePolicyResponse(row) : null };
  }

  evaluate(tenantId: string, scope: ActorOrganizationScope, invoiceId: string) {
    return evaluateObligation(
      this.prisma,
      tenantId,
      scope,
      invoiceId,
      new Date(),
    );
  }
}
