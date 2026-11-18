import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';
import { PublishConsentPolicyDto } from './dto/publish-consent-policy.dto';

export const CONSENT_POLICY_PUBLISH_OPERATION =
  'clinical.consent_policy.publish';

/**
 * FR-002 / LB-07: publishes the next consent/assent policy version for one
 * school. Versions are append-only; the latest version is the one encounter
 * operations read at commit. Idempotent on (tenant, intent id).
 */
@Injectable()
export class ClinicalConsentPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: PublishConsentPolicyDto,
  ) {
    if (!scopeCoversOrganization(scope, dto.organization_id)) {
      throw new ForbiddenException('Organization is outside the actor scope');
    }
    const digest = effectDigest(
      CONSENT_POLICY_PUBLISH_OPERATION,
      {
        tenantId,
        organizationId: dto.organization_id,
        actorId,
        intentId: dto.intent_id,
      },
      { policy_ref: dto.policy_ref },
    );
    const prior = await this.prisma.clinical_consent_policy_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.effect_digest !== digest) {
        throw new ConflictException(
          'This intent id was used for a different consent policy publication',
        );
      }
      return { ...policyResponse(prior), replayed: true };
    }
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.clinical_consent_policy_versions.findFirst({
        where: { tenant_id: tenantId, organization_id: dto.organization_id },
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      });
      const row = await tx.clinical_consent_policy_versions.create({
        data: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          version_no: (latest?.version_no ?? 0) + 1,
          policy_ref: dto.policy_ref,
          published_by: actorId,
          intent_id: dto.intent_id,
          effect_digest: digest,
        },
      });
      return { ...policyResponse(row), replayed: false };
    });
  }
}

function policyResponse(row: {
  id: string;
  organization_id: string;
  version_no: number;
  policy_ref: string;
  published_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    version_no: row.version_no,
    policy_ref: row.policy_ref,
    published_at: row.published_at.toISOString(),
  };
}
