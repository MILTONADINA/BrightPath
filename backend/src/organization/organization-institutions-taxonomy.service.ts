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
  evaluateInstitutionOperation,
} from './organization-activation-applicability.helper';
import {
  DEFAULT_PAGE,
  INSTITUTION_SETUP_SCHEMA,
  type InstitutionType,
} from './organization-institutions-taxonomy.constants';
import {
  type LeafContext,
  type SetupActor,
  keysetPage,
  loadLeaf,
  taxonomyView,
} from './organization-institutions-scope.helper';
import type { PublicationApproval } from './organization-institution-approval.types';
import {
  appendTaxonomyVersion,
  latestTaxonomyVersion,
} from './organization-institutions-taxonomy-append.helper';
import {
  InstitutionModelAppendTaxonomyDto,
  InstitutionModelKeysetQueryDto,
} from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/**
 * FR-003 / US-62.1: taxonomy versions are append-only classification data on
 * the leaf. Appending one enables nothing; whether any operation runs is
 * decided only by the signed profile through evaluateOperationAccess.
 */
@Injectable()
export class OrganizationInstitutionsTaxonomyService {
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
    institutionType?: InstitutionType,
  ): Promise<LeafContext> {
    assertInstitutionOperationAdmitted(
      { operation: capability, rowId: ROW[capability], institutionType },
      this.activation,
      organizationId,
    );
    await this.authority.assert(actor, capability, organizationId);
    const ctx = { ...actor, organizationId };
    await loadLeaf(this.prisma, ctx);
    return ctx;
  }

  private latest(ctx: LeafContext) {
    return latestTaxonomyVersion(this.prisma, ctx);
  }

  async append(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelAppendTaxonomyDto,
    idempotencyKey: string,
    approval?: PublicationApproval,
  ) {
    const ctx = await this.enter(
      actor,
      organizationId,
      CAP.TAXONOMY_APPEND,
      dto.institution_type,
    );
    return appendTaxonomyVersion(
      this.prisma,
      ctx,
      organizationId,
      dto,
      idempotencyKey,
      undefined,
      approval,
    );
  }

  async list(
    actor: SetupActor,
    organizationId: string,
    query: InstitutionModelKeysetQueryDto,
  ) {
    const ctx = await this.enter(actor, organizationId, CAP.TAXONOMY_READ);
    const limit = query.limit ?? DEFAULT_PAGE;
    return requireAppliedSchema(feature, migration, async () => {
      const rows = await this.prisma.institution_taxonomy_versions.findMany({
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
        items: page.items.map(taxonomyView),
        pagination: 'LIVE_KEYSET' as const,
      };
    });
  }

  /**
   * FR-003 probe: the verdict for one exact operation under the CURRENT
   * classification. The taxonomy can only add a tier dependency; it never
   * removes one, so a change of type cannot turn an operation on.
   */
  async operationAccess(
    actor: SetupActor,
    organizationId: string,
    operation: string,
  ) {
    const ctx = await this.enter(
      actor,
      organizationId,
      CAP.OPERATION_ACCESS_READ,
    );
    return requireAppliedSchema(feature, migration, async () => {
      const current = await this.latest(ctx);
      const rowId = (ROW as Record<string, string>)[operation] ?? '';
      const verdict = evaluateInstitutionOperation(
        {
          operation,
          rowId,
          institutionType:
            (current?.institution_type as InstitutionType) ?? null,
        },
        this.activation,
      );
      return {
        operation,
        allowed: verdict.allowed,
        refusal: verdict.refusal,
        blockers: verdict.applicability.blockers.map((b) => ({
          cell: b.cell,
          reason: b.reason,
        })),
      };
    });
  }
}
