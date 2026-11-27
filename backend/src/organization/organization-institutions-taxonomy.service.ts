import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  INSTITUTION_SETUP_CAPABILITIES as CAP,
  INSTITUTION_SETUP_GRANTS,
  INSTITUTION_SETUP_OPERATION_ROW as ROW,
  type InstitutionSetupCapability,
  type InstitutionSetupGrants,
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
  auditSetup,
  authorizeSetup,
  idempotencyConflict,
  isUniqueViolation,
  keysetPage,
  loadLeaf,
  semanticDigest,
  taxonomyView,
  versionConflict,
} from './organization-institutions-scope.helper';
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
    @Inject(INSTITUTION_SETUP_GRANTS)
    private readonly grants: InstitutionSetupGrants,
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
    await authorizeSetup(this.prisma, this.grants, actor, capability, organizationId);
    const ctx = { ...actor, organizationId };
    await loadLeaf(this.prisma, ctx);
    return ctx;
  }

  private latest(ctx: LeafContext) {
    return this.prisma.institution_taxonomy_versions.findFirst({
      where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
      orderBy: { version_no: 'desc' },
    });
  }

  async append(
    actor: SetupActor,
    organizationId: string,
    dto: InstitutionModelAppendTaxonomyDto,
    idempotencyKey: string,
  ) {
    const ctx = await this.enter(actor, organizationId, CAP.TAXONOMY_APPEND, dto.institution_type);
    const digest = semanticDigest(CAP.TAXONOMY_APPEND, {
      organization_id: organizationId,
      base_version_no: dto.base_version_no,
      institution_type: dto.institution_type,
      local_label: dto.local_label ?? null,
    });
    const scope = { tenant_id: ctx.tenantId, organization_id: ctx.organizationId };
    return requireAppliedSchema(feature, migration, async () => {
      const findPrior = () =>
        this.prisma.institution_taxonomy_versions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        });
      const prior = await findPrior();
      if (prior) {
        if (prior.intent_digest !== digest) throw idempotencyConflict();
        return { ...taxonomyView(prior), enabled_operations: [] as string[] };
      }
      const current = await this.latest(ctx);
      if ((current?.version_no ?? null) !== dto.base_version_no) {
        throw versionConflict(current?.version_no ?? null);
      }
      try {
        return await this.prisma.$transaction(async (tx) => {
          const row = await tx.institution_taxonomy_versions.create({
            data: {
              ...scope,
              version_no: dto.base_version_no + 1,
              institution_type: dto.institution_type,
              local_label: dto.local_label ?? null,
              operation_id: CAP.TAXONOMY_APPEND,
              intent_id: dto.intent_id,
              intent_digest: digest,
              idempotency_key: idempotencyKey,
              created_by: ctx.userId,
            },
          });
          await auditSetup(tx, ctx, 'taxonomy.version.appended', 'institution_taxonomy_version', row.id, {
            version_no: row.version_no,
            institution_type: row.institution_type,
          });
          return { ...taxonomyView(row), enabled_operations: [] as string[] };
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const raced = await findPrior();
        if (raced && raced.intent_digest === digest) {
          return { ...taxonomyView(raced), enabled_operations: [] as string[] };
        }
        if (raced) throw idempotencyConflict();
        throw versionConflict((await this.latest(ctx))?.version_no ?? null);
      }
    });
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
      return { ...page, items: page.items.map(taxonomyView) };
    });
  }

  /**
   * FR-003 probe: the verdict for one exact operation under the CURRENT
   * classification. The taxonomy can only add a tier dependency; it never
   * removes one, so a change of type cannot turn an operation on.
   */
  async operationAccess(actor: SetupActor, organizationId: string, operation: string) {
    const ctx = await this.enter(actor, organizationId, CAP.OPERATION_ACCESS_READ);
    return requireAppliedSchema(feature, migration, async () => {
      const current = await this.latest(ctx);
      const rowId = (ROW as Record<string, string>)[operation] ?? '';
      const verdict = evaluateInstitutionOperation(
        {
          operation,
          rowId,
          institutionType: (current?.institution_type as InstitutionType) ?? null,
        },
        this.activation,
      );
      return {
        operation,
        allowed: verdict.allowed,
        refusal: verdict.refusal,
        blockers: verdict.applicability.blockers.map((b) => ({ cell: b.cell, reason: b.reason })),
      };
    });
  }
}
