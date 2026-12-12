import { Injectable, NotFoundException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { lmsRefusalToException } from './lms-content-refusal.helper';
import {
  type LmsContentPolicyValue,
  materialSourceRules,
  sameContentPolicy,
  validateContentPolicyInput,
} from './lms-content-policy-input.helper';
import {
  intentReusedWithDifferentRequest,
  isIntentReplay,
} from './lms-material-publication-record.helper';
import type {
  LmsContentPolicySignDto,
  LmsContentPolicyViewDto,
  LmsContentSourceRulesResponseDto,
} from './dto/lms-content.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export interface LmsContentPolicyActor {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
}

interface PolicyRow extends LmsContentPolicyValue {
  id: string;
  organization_id: string;
  version_no: number;
  signed_by: string;
  created_at: Date;
}

const view = (row: PolicyRow): LmsContentPolicyViewDto => ({
  id: row.id,
  organization_id: row.organization_id,
  version_no: row.version_no,
  categories: row.categories,
  locales: row.locales,
  description_min_chars: row.description_min_chars,
  description_max_chars: row.description_max_chars,
  review_separation_required: row.review_separation_required,
  created_at: row.created_at.toISOString(),
});

/**
 * FR-006 / FR-008 / LB-07: a school's content policy is a signed, append-only,
 * versioned record with no default. Signing is a compare-and-set on the latest
 * version, idempotent by intent_id, and writes the version and its audit fact in
 * one transaction. Every query carries tenant AND school predicates (Prisma runs
 * as service_role and bypasses RLS).
 */
@Injectable()
export class LmsContentPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** The type-to-source table the create and edit paths enforce. */
  sourceRules(): LmsContentSourceRulesResponseDto {
    return { rules: materialSourceRules() };
  }

  /** The school's latest signed policy; none answers the coded not-configured refusal. */
  async current(
    tenantId: string,
    scope: ActorOrganizationScope,
    organizationId: string,
  ): Promise<LmsContentPolicyViewDto> {
    await this.assertSchool(tenantId, scope, organizationId);
    const row = await this.prisma.lms_content_policies.findFirst({
      where: { tenant_id: tenantId, organization_id: organizationId },
      orderBy: { version_no: 'desc' },
    });
    if (!row) throw lmsRefusalToException('POLICY_NOT_CONFIGURED');
    return view(row);
  }

  async sign(
    actor: LmsContentPolicyActor,
    dto: LmsContentPolicySignDto,
  ): Promise<LmsContentPolicyViewDto> {
    await this.assertSchool(actor.tenantId, actor.scope, dto.organization_id);
    const verdict = validateContentPolicyInput(dto);
    if (!verdict.ok) throw lmsRefusalToException(verdict.refusal);
    const prior = await this.findIntent(actor.tenantId, dto.intent_id);
    if (prior) return this.replay(prior, actor, dto, verdict.value);
    const latest = await this.prisma.lms_content_policies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
      },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    });
    if ((latest?.version_no ?? 0) !== dto.base_version) {
      throw lmsRefusalToException('POLICY_BASE_VERSION_STALE');
    }
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.lms_content_policies.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            version_no: dto.base_version + 1,
            ...verdict.value,
            signed_by: actor.userId,
            intent_id: dto.intent_id,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.userId,
            action: 'LMS_CONTENT_POLICY_SIGNED',
            resource_type: 'LmsContentPolicy',
            resource_id: created.id,
            school_id: dto.organization_id,
            changes: {
              version_no: created.version_no,
              category_count: verdict.value.categories.length,
              locale_count: verdict.value.locales.length,
            },
            status: 'success',
          },
        });
        return created;
      });
      return view(row);
    } catch (error) {
      if (!isIntentReplay(error)) throw error;
      // Lost a race: the same intent committed first (replay), or another
      // signer took this version number (stale).
      const raced = await this.findIntent(actor.tenantId, dto.intent_id);
      if (raced) return this.replay(raced, actor, dto, verdict.value);
      throw lmsRefusalToException('POLICY_BASE_VERSION_STALE');
    }
  }

  /** A reused intent returns the original version only for the identical request. */
  private replay(
    prior: PolicyRow,
    actor: LmsContentPolicyActor,
    dto: LmsContentPolicySignDto,
    value: LmsContentPolicyValue,
  ): LmsContentPolicyViewDto {
    if (
      prior.organization_id !== dto.organization_id ||
      prior.signed_by !== actor.userId ||
      prior.version_no !== dto.base_version + 1 ||
      !sameContentPolicy(prior, value)
    ) {
      throw intentReusedWithDifferentRequest();
    }
    return view(prior);
  }

  private findIntent(
    tenantId: string,
    intentId: string,
  ): Promise<PolicyRow | null> {
    return this.prisma.lms_content_policies.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  /** A school outside the caller's scope or tenant answers 404 (no existence leak). */
  private async assertSchool(
    tenantId: string,
    scope: ActorOrganizationScope,
    organizationId: string,
  ): Promise<void> {
    const school = scopeCoversOrganization(scope, organizationId)
      ? await this.prisma.organizations.findFirst({
          where: { id: organizationId, tenant_id: tenantId },
          select: { id: true },
        })
      : null;
    if (!school) throw new NotFoundException('School not found');
  }
}
