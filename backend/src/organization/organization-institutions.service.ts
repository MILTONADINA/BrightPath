import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_SETUP_AUTHORITY,
  type InstitutionSetupAuthority,
} from './organization-institutions-authority';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  INSTITUTION_SETUP_CAPABILITIES as CAP,
  INSTITUTION_SETUP_OPERATION_ROW as ROW,
} from '../common/capabilities/institution-model-setup.capabilities';
import {
  INSTITUTION_ACTIVATION_SOURCE,
  type InstitutionActivationSource,
  assertInstitutionOperationAdmitted,
} from './organization-activation-applicability.helper';
import {
  GROUP_ROOT_TYPE,
  INSTITUTION_LEAF_TYPE,
  INSTITUTION_SETUP_SCHEMA,
} from './organization-institutions-taxonomy.constants';
import {
  type SetupActor,
  type TaxonomyRow,
  idempotencyConflict,
  institutionView,
  isUniqueViolation,
  semanticDigest,
} from './organization-institutions-scope.helper';
import { createInstitutionRows } from './organization-institutions-create.helper';
import { InstitutionModelCreateInstitutionDto } from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/**
 * FR-004 / US-62.2: an institution of ANY type is one organizations row of type
 * 'school' (the ADR-006 leaf) plus exactly one same-tenant schools profile plus
 * taxonomy version 1, created in ONE transaction. No other leaf type exists.
 */
@Injectable()
export class OrganizationInstitutionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSTITUTION_SETUP_AUTHORITY)
    private readonly authority: InstitutionSetupAuthority,
    @Inject(INSTITUTION_ACTIVATION_SOURCE)
    private readonly activation: InstitutionActivationSource,
  ) {}

  async create(
    actor: SetupActor,
    dto: InstitutionModelCreateInstitutionDto,
    idempotencyKey: string,
  ) {
    assertInstitutionOperationAdmitted(
      {
        operation: CAP.CREATE,
        rowId: ROW[CAP.CREATE],
        institutionType: dto.institution_type,
      },
      this.activation,
      actor.tenantId,
    );
    if (
      dto.organization_type !== undefined &&
      dto.organization_type !== INSTITUTION_LEAF_TYPE
    ) {
      throw new DomainException(
        ErrorCode.LEAF_TYPE_INVALID,
        'An institution is always a school leaf; no other leaf type exists',
        { accepted: [INSTITUTION_LEAF_TYPE] },
      );
    }
    await this.authority.assert(actor, CAP.CREATE, null);
    const parentId = dto.parent_organization_id ?? null;
    const digest = semanticDigest(CAP.CREATE, {
      name: dto.name,
      institution_type: dto.institution_type,
      // Absent stays absent (JSON drops undefined), so prior digests replay.
      institution_level: dto.institution_level,
      local_label: dto.local_label ?? null,
      parent_organization_id: parentId,
    });
    return requireAppliedSchema(feature, migration, async () => {
      const prior = await this.findPrior(actor, dto.intent_id);
      if (prior) return this.replay(actor, prior, digest);
      if (parentId) await this.assertGroupRoot(actor, parentId);
      try {
        return await createInstitutionRows(
          this.prisma,
          actor,
          dto,
          parentId,
          digest,
          idempotencyKey,
        );
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const raced = await this.findPrior(actor, dto.intent_id);
        if (!raced) throw error;
        return this.replay(actor, raced, digest);
      }
    });
  }

  /** Creation intent is tenant-level: no leaf exists before the first write. */
  private findPrior(actor: SetupActor, intentId: string) {
    return this.prisma.institution_taxonomy_versions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        intent_id: intentId,
        operation_id: CAP.CREATE,
      },
    });
  }

  private async replay(actor: SetupActor, prior: TaxonomyRow, digest: string) {
    if (prior.intent_digest !== digest) throw idempotencyConflict();
    const school = await this.prisma.schools.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: prior.organization_id,
      },
      select: { id: true },
    });
    if (!school) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Institution not found',
      );
    }
    return institutionView(
      prior.organization_id,
      INSTITUTION_LEAF_TYPE,
      school.id,
      prior,
    );
  }

  private async assertGroupRoot(actor: SetupActor, parentId: string) {
    const parent = await this.prisma.organizations.findFirst({
      where: { id: parentId, tenant_id: actor.tenantId, type: GROUP_ROOT_TYPE },
      select: { id: true },
    });
    if (!parent) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Group root not found',
      );
    }
  }
}
