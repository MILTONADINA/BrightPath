import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_SETUP_AUTHORITY,
  type InstitutionSetupAuthority,
} from './organization-institutions-authority';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  INSTITUTION_SETUP_CAPABILITIES as CAP,
  INSTITUTION_SETUP_OPERATION_ROW as ROW,
  type InstitutionSetupCapability,
} from '../common/capabilities/institution-model-setup.capabilities';
import {
  INSTITUTION_ACTIVATION_SOURCE,
  type InstitutionActivationSource,
  assertInstitutionOperationAdmitted,
} from './organization-activation-applicability.helper';
import {
  DEFAULT_PAGE,
  INSTITUTION_SETUP_SCHEMA,
} from './organization-institutions-taxonomy.constants';
import {
  type LeafContext,
  type SetupActor,
  keysetPage,
  loadLeaf,
} from './organization-institutions-scope.helper';
import {
  type PolicyResolution,
  type PolicyVersionFacts,
  type SubjectRelationshipFacts,
  findMissingPolicyElements,
  resolvePolicyForSubject,
} from './organization-institution-policy-resolver.helper';
import type { PublicationApproval } from './organization-institution-approval.types';
import { publishPolicyVersion } from './organization-institution-policy-publish.helper';
import { policyView } from './organization-institutions-policy-view.helper';
import {
  InstitutionModelKeysetQueryDto,
  InstitutionModelPublishPolicyDto,
} from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/**
 * FR-005 / US-62.3: versioned age, guardian, calendar, grading and attendance
 * policy per institution. Versions are immutable; each version's window ends
 * where the next one starts, so windows never overlap.
 */
@Injectable()
export class OrganizationInstitutionPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSTITUTION_SETUP_AUTHORITY)
    private readonly authority: InstitutionSetupAuthority,
    @Inject(INSTITUTION_ACTIVATION_SOURCE)
    private readonly activation: InstitutionActivationSource,
  ) {}

  private async enter(
    actor: SetupActor,
    organizationId: string,
    capability: InstitutionSetupCapability,
  ) {
    assertInstitutionOperationAdmitted(
      { operation: capability, rowId: ROW[capability] },
      this.activation,
      organizationId,
    );
    await this.authority.assert(actor, capability, organizationId);
    const ctx: LeafContext = { ...actor, organizationId };
    await loadLeaf(this.prisma, ctx);
    return ctx;
  }

  async publish(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelPublishPolicyDto,
    idempotencyKey: string,
    approval?: PublicationApproval,
  ) {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_PUBLISH);
    const missing = findMissingPolicyElements(
      dto as unknown as Record<string, Record<string, unknown>>,
    );
    return publishPolicyVersion(
      this.prisma,
      ctx,
      organizationId,
      dto,
      idempotencyKey,
      missing,
      approval,
    );
  }

  async history(
    actor: SetupActor,
    organizationId: string,
    query: InstitutionModelKeysetQueryDto,
  ) {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_READ);
    const limit = query.limit ?? DEFAULT_PAGE;
    return requireAppliedSchema(feature, migration, async () => {
      const rows = await this.prisma.institution_policy_versions.findMany({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          ...(query.before_version_no
            ? { version_no: { lt: query.before_version_no } }
            : {}),
        },
        orderBy: { version_no: 'desc' },
        take: limit + 1,
      });
      const page = keysetPage(rows, limit);
      return {
        ...page,
        items: page.items.map(policyView),
        pagination: 'LIVE_KEYSET' as const,
      };
    });
  }

  /**
   * Resolution for another feature's service: the caller supplies the subject's
   * CURRENT relationship facts, read with its own tenant + leaf predicates.
   * Institution type is never read here.
   */
  async resolveForSubject(
    actor: SetupActor,
    organizationId: string,
    subject: SubjectRelationshipFacts,
    at: Date,
  ): Promise<PolicyResolution> {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_RESOLVE);
    return requireAppliedSchema(feature, migration, async () => {
      const effective = await this.prisma.institution_policy_versions.findFirst(
        {
          where: {
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
            effective_from: { lte: at },
          },
          orderBy: { effective_from: 'desc' },
        },
      );
      const versions = effective
        ? [effective as unknown as PolicyVersionFacts]
        : [];
      return resolvePolicyForSubject(versions, subject, at);
    });
  }
}
